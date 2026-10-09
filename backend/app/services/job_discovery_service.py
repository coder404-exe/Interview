
import httpx
import time
import html
import logging
import re

from bs4 import BeautifulSoup
from datetime import datetime, timezone
from threading import Lock


logger = logging.getLogger(__name__)


class JobDiscoveryService:

    COMPANIES = {
        "Anthropic": {
            "provider": "greenhouse",
            "board": "anthropic"
        },
        "Databricks": {
            "provider": "greenhouse",
            "board": "databricks"
        },
        "Cloudflare": {
            "provider": "greenhouse",
            "board": "cloudflare"
        },
        "Stripe": {
            "provider": "greenhouse",
            "board": "stripe"
        },
        "Coinbase": {
            "provider": "greenhouse",
            "board": "coinbase"
        },
        "Figma": {
            "provider": "greenhouse",
            "board": "figma"
        },
        "Discord": {
            "provider": "greenhouse",
            "board": "discord"
        },
        "Palantir": {
            "provider": "lever",
            "board": "palantir"
        }
    }

    def __init__(self):

        self.cache = {}
        self.cache_lock = Lock()

        self.cache_ttl = 300
        self.timeout = 30

        self.headers = {
            "Accept": "application/json",
            "User-Agent": "InterviewAI/1.0"
        }

    @staticmethod
    def current_time():

        return datetime.now(
            timezone.utc
        ).isoformat()

    @staticmethod
    def clean_html(value):

        if not value:
            return ""

        decoded = html.unescape(str(value))

        soup = BeautifulSoup(
            decoded,
            "html.parser"
        )

        for tag in soup([
            "script", "style", "noscript"
        ]):
            tag.decompose()

        text = soup.get_text(
            separator="\n",
            strip=True
        )

        text = re.sub(
            r"\n{3,}",
            "\n\n",
            text
        )

        return text.strip()

    def get_companies(self):

        return [
            {
                "name": company,
                "provider": config["provider"]
            }
            for company, config in sorted(
                self.COMPANIES.items()
            )
        ]

    def get_company_config(self, company):

        for name, config in self.COMPANIES.items():

            if name.casefold() == company.strip().casefold():

                return name, config

        raise ValueError(
            f"Unsupported company: {company}"
        )

    def request_json(self, url):

        response = httpx.get(
            url,
            headers=self.headers,
            timeout=self.timeout
        )

        response.raise_for_status()

        return response.json()

    def fetch_jobs(self, company, config):

        provider = config["provider"]
        board = config["board"]

        jobs = []

        if provider == "greenhouse":

            url = (
                "https://boards-api.greenhouse.io"
                f"/v1/boards/{board}/jobs"
            )

            data = self.request_json(url)

            for job in data.get("jobs", []):

                if not job.get("id") or not job.get("title"):
                    continue

                jobs.append({
                    "id": str(job["id"]),
                    "company": company,
                    "title": job["title"],
                    "location": (
                        job.get("location") or {}
                    ).get("name", ""),
                    "url": job.get("absolute_url", ""),
                    "provider": provider,
                    "updated_at": job.get("updated_at")
                })

        elif provider == "lever":

            url = (
                "https://api.lever.co"
                f"/v0/postings/{board}?mode=json"
            )

            data = self.request_json(url)

            if not isinstance(data, list):
                raise RuntimeError(
                    "Unexpected Lever response"
                )

            for job in data:

                if not job.get("id") or not job.get("text"):
                    continue

                categories = job.get("categories") or {}

                jobs.append({
                    "id": str(job["id"]),
                    "company": company,
                    "title": job["text"],
                    "location": categories.get(
                        "location", ""
                    ),
                    "url": job.get("hostedUrl", ""),
                    "provider": provider,
                    "updated_at": None
                })

        jobs.sort(
            key=lambda job: job["title"].casefold()
        )

        return jobs

    def get_jobs(
        self,
        company,
        search="",
        location="",
        limit=100,
        offset=0,
        refresh=False
    ):

        company, config = self.get_company_config(
            company
        )

        start = time.perf_counter()

        limit = max(1, min(int(limit), 200))
        offset = max(0, int(offset))

        with self.cache_lock:

            cached = self.cache.get(company)

        cache_hit = bool(
            cached
            and not refresh
            and time.monotonic() - cached["time"]
            < self.cache_ttl
        )

        if cache_hit:

            jobs = cached["jobs"]
            retrieved_at = cached["retrieved_at"]

        else:

            jobs = self.fetch_jobs(
                company,
                config
            )

            retrieved_at = self.current_time()

            with self.cache_lock:

                self.cache[company] = {
                    "jobs": jobs,
                    "time": time.monotonic(),
                    "retrieved_at": retrieved_at
                }

        search = search.strip().casefold()
        location = location.strip().casefold()

        filtered = [
            job for job in jobs
            if (
                not search
                or search in job["title"].casefold()
            )
            and (
                not location
                or location in (
                    job.get("location") or ""
                ).casefold()
            )
        ]

        return {
            "company": company,
            "provider": config["provider"],
            "total_jobs": len(jobs),
            "matching_jobs": len(filtered),
            "returned_jobs": len(
                filtered[offset:offset + limit]
            ),
            "jobs": filtered[offset:offset + limit],
            "offset": offset,
            "limit": limit,
            "cache_hit": cache_hit,
            "retrieved_at": retrieved_at,
            "execution_time": round(
                time.perf_counter() - start,
                3
            )
        }

    def get_job_description(self, company, job_id):

        company, config = self.get_company_config(
            company
        )

        job_id = str(job_id).strip()

        provider = config["provider"]
        board = config["board"]

        start = time.perf_counter()

        if provider == "greenhouse":

            if not re.fullmatch(r"[0-9]+", job_id):

                raise ValueError(
                    "Invalid Greenhouse job ID"
                )

            url = (
                "https://boards-api.greenhouse.io"
                f"/v1/boards/{board}/jobs/{job_id}"
            )

            job = self.request_json(url)

            description = self.clean_html(
                job.get("content", "")
            )

            title = job.get("title", "")

            location = (
                job.get("location") or {}
            ).get("name", "")

            source_url = job.get(
                "absolute_url", ""
            )

        elif provider == "lever":

            if not re.fullmatch(
                r"[a-fA-F0-9-]{36}",
                job_id
            ):

                raise ValueError(
                    "Invalid Lever job ID"
                )

            url = (
                "https://api.lever.co"
                f"/v0/postings/{board}/{job_id}"
            )

            job = self.request_json(url)

            sections = []

            opening = (
                job.get("descriptionPlain")
                or job.get("description")
                or ""
            )

            sections.append(
                self.clean_html(opening)
            )

            for section in job.get("lists") or []:

                sections.append(
                    self.clean_html(
                        section.get("text", "")
                    )
                )

                sections.append(
                    self.clean_html(
                        section.get("content", "")
                    )
                )

            sections.append(
                self.clean_html(
                    job.get("additionalPlain")
                    or job.get("additional")
                    or ""
                )
            )

            description = "\n\n".join(
                section for section in sections
                if section
            )

            title = job.get("text", "")

            location = (
                job.get("categories") or {}
            ).get("location", "")

            source_url = job.get(
                "hostedUrl", ""
            )

        else:

            raise ValueError(
                "Unsupported job provider"
            )

        if not title or not description:

            raise RuntimeError(
                "Job description unavailable"
            )

        return {
            "id": job_id,
            "company": company,
            "title": title,
            "location": location,
            "description": description,
            "description_length": len(description),
            "source_url": source_url,
            "provider": provider,
            "jd_status": "retrieved_from_job_board",
            "retrieved_at": self.current_time(),
            "execution_time": round(
                time.perf_counter() - start,
                3
            )
        }


job_discovery_service = JobDiscoveryService()
