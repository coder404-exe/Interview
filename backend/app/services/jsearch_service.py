
import os
import re
import time
import httpx

from copy import deepcopy
from pathlib import Path
from datetime import datetime, timezone
from threading import Lock
from urllib.parse import urlparse
from dotenv import load_dotenv


ENV_PATH = Path(__file__).resolve().parents[2] / ".env"

load_dotenv(ENV_PATH)


class JSearchService:

    BASE_URL = (
        "https://api.openwebninja.com/jsearch"
    )

    COMPANY_ALIASES = {
        "tcs": [
            "TCS",
            "Tata Consultancy Services"
        ],
        "hcltech": [
            "HCLTech",
            "HCL Technologies",
            "HCL Tech"
        ],
        "ltimindtree": [
            "LTIMindtree",
            "LTI Mindtree",
            "LTM"
        ],
        "persistent systems": [
            "Persistent Systems",
            "Persistent"
        ],
        "meta": [
            "Meta",
            "Meta Platforms"
        ],
        "ibm": [
            "IBM",
            "International Business Machines"
        ],
        "amazon": [
            "Amazon",
            "Amazon Web Services",
            "AWS"
        ],
        "jpmorgan chase": [
            "JPMorgan Chase",
            "JPMorganChase",
            "JP Morgan Chase",
            "JPMorgan",
            "JP Morgan"
        ]
    }

    def __init__(self):

        self.api_key = os.getenv(
            "JSEARCH_API_KEY", ""
        ).strip()

        self.cache = {}
        self.cache_ttl = 1800
        self.max_cache_entries = 100
        self.lock = Lock()
        self.timeout = 40

    @staticmethod
    def current_time():

        return datetime.now(
            timezone.utc
        ).isoformat()

    @staticmethod
    def normalize_name(value):

        return re.sub(
            r"[^a-z0-9]+",
            " ",
            str(value).casefold()
        ).strip()

    def matches_company(self, company, employer):

        aliases = self.COMPANY_ALIASES.get(
            company.casefold(),
            [company]
        )

        employer = self.normalize_name(employer)

        suffixes = (
            " private limited",
            " pvt ltd",
            " limited",
            " ltd",
            " inc",
            " corporation",
            " corp",
            " llc",
            " india"
        )

        def remove_suffixes(name):

            changed = True

            while changed:

                changed = False

                for suffix in suffixes:

                    if name.endswith(suffix):

                        name = name[
                            :-len(suffix)
                        ].strip()

                        changed = True

            return name

        employer = remove_suffixes(employer)

        return any(
            employer == remove_suffixes(
                self.normalize_name(alias)
            )
            for alias in aliases
        )

    @staticmethod
    def valid_url(value):

        if not isinstance(value, str):
            return ""

        try:

            parsed = urlparse(value)

            if (
                parsed.scheme in ("http", "https")
                and parsed.hostname
                and not parsed.username
                and not parsed.password
            ):
                return value

        except ValueError:
            pass

        return ""

    def request(self, endpoint, params):

        if not self.api_key:

            raise RuntimeError(
                "JSEARCH_API_KEY is missing "
                "from backend/.env"
            )

        try:

            response = httpx.get(
                f"{self.BASE_URL}/{endpoint}",
                headers={
                    "x-api-key": self.api_key,
                    "Accept": "application/json"
                },
                params=params,
                timeout=self.timeout,
                follow_redirects=False
            )

        except httpx.TimeoutException:

            raise RuntimeError(
                "JSearch request timed out."
            ) from None

        except httpx.RequestError:

            raise RuntimeError(
                "Unable to connect to JSearch."
            ) from None

        if response.status_code in (401, 403):

            raise RuntimeError(
                "JSearch authentication or "
                "subscription failed."
            )

        if response.status_code == 429:

            raise RuntimeError(
                "JSearch quota or rate limit reached."
            )

        if response.status_code != 200:

            raise RuntimeError(
                f"JSearch HTTP error: "
                f"{response.status_code}"
            )

        try:

            payload = response.json()

        except ValueError:

            raise RuntimeError(
                "JSearch returned invalid JSON."
            ) from None

        if payload.get("status") != "OK":

            raise RuntimeError(
                "JSearch returned an unsuccessful response."
            )

        data = payload.get("data")

        if not isinstance(data, list):

            raise RuntimeError(
                "Unexpected JSearch response format."
            )

        return data

    def normalize_job(self, job):

        description = str(
            job.get("job_description") or ""
        ).strip()

        location = job.get("job_location")

        if not location:

            location = ", ".join(
                str(value)
                for value in [
                    job.get("job_city"),
                    job.get("job_state"),
                    job.get("job_country")
                ]
                if value
            )

        source_url = self.valid_url(
            job.get("job_apply_link")
        )

        return {
            "id": str(job.get("job_id") or ""),
            "company": job.get("employer_name") or "",
            "title": job.get("job_title") or "",
            "location": location or "Not specified",
            "url": source_url,
            "source_url": source_url,
            "provider": "jsearch",
            "publisher": job.get("job_publisher"),
            "description": description,
            "description_length": len(description),
            "jd_status": (
                "retrieved_from_aggregator"
                if description
                else "unavailable"
            ),
            "vacancy_status": "aggregator_reported",
            "posted_at": job.get(
                "job_posted_at_datetime_utc"
            ),
            "employment_type": job.get(
                "job_employment_type"
            ),
            "remote": job.get(
                "job_is_remote", False
            ),
            "salary_min": job.get("job_min_salary"),
            "salary_max": job.get("job_max_salary"),
            "salary_currency": job.get(
                "job_salary_currency"
            ),
            "salary_period": job.get(
                "job_salary_period"
            ),
            "retrieved_at": self.current_time()
        }

    def get_jobs(
        self,
        company,
        search="",
        location="India",
        country="in",
        refresh=False
    ):

        start = time.perf_counter()

        company = company.strip()
        search = search.strip()
        location = location.strip()
        country = country.strip().lower()

        if not company:

            raise ValueError(
                "Company name is required."
            )

        if not re.fullmatch(r"[a-z]{2}", country):

            raise ValueError(
                "Country must be a two-letter code."
            )

        cache_key = (
            company.casefold(),
            search.casefold(),
            location.casefold(),
            country
        )

        # Lock also prevents simultaneous duplicate
        # requests from consuming extra API quota.

        with self.lock:

            cached = self.cache.get(cache_key)

            if (
                not refresh
                and cached
                and time.monotonic() - cached["time"]
                < self.cache_ttl
            ):

                result = deepcopy(cached["result"])

                result["cache_hit"] = True

                result["execution_time"] = round(
                    time.perf_counter() - start,
                    3
                )

                return result

            query = " ".join(
                part for part in [
                    company,
                    search or "jobs",
                    f"in {location}" if location else ""
                ]
                if part
            )

            raw_jobs = self.request(
                "search",
                {
                    "query": query,
                    "page": 1,
                    "num_pages": 1,
                    "country": country,
                    "language": "en",
                    "date_posted": "month"
                }
            )

            jobs = []
            seen_ids = set()
            seen_urls = set()

            for raw_job in raw_jobs:

                if not isinstance(raw_job, dict):
                    continue

                job = self.normalize_job(raw_job)

                if not self.matches_company(
                    company,
                    job["company"]
                ):
                    continue

                if (
                    not job["id"]
                    or not job["title"]
                    or not job["url"]
                    or not job["description"]
                ):
                    continue

                if (
                    job["id"] in seen_ids
                    or job["url"] in seen_urls
                ):
                    continue

                seen_ids.add(job["id"])
                seen_urls.add(job["url"])

                jobs.append(job)

            result = {
                "company": company,
                "provider": "jsearch",
                "query": query,
                "raw_jobs": len(raw_jobs),
                "matching_jobs": len(jobs),
                "returned_jobs": len(jobs),
                "jobs": jobs,
                "cache_hit": False,
                "retrieved_at": self.current_time(),
                "execution_time": round(
                    time.perf_counter() - start,
                    3
                )
            }

            if len(self.cache) >= self.max_cache_entries:

                oldest = min(
                    self.cache,
                    key=lambda key: self.cache[key]["time"]
                )

                self.cache.pop(oldest, None)

            self.cache[cache_key] = {
                "time": time.monotonic(),
                "result": deepcopy(result)
            }

            return result

    def get_job_description(self, company, job_id):

        # Reuse the JD already returned by search.
        # No additional external API request.

        with self.lock:

            for entry in self.cache.values():

                if (
                    time.monotonic() - entry["time"]
                    >= self.cache_ttl
                ):
                    continue

                for job in entry["result"]["jobs"]:

                    if (
                        job["id"] == str(job_id)
                        and self.matches_company(
                            company,
                            job["company"]
                        )
                    ):

                        return deepcopy(job)

        raise ValueError(
            "Job is no longer in cache. "
            "Please search for vacancies again."
        )


jsearch_service = JSearchService()
