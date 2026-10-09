from ddgs import DDGS
from urllib.parse import urlparse
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
import logging

logger = logging.getLogger(__name__)


class WebSearchService:

    def __init__(self):
        self.providers = ["yahoo", "auto"]
        self.timeout = 8

    @staticmethod
    def is_valid_url(url):
        try:
            parsed = urlparse(url)

            return (
                parsed.scheme in ("http", "https")
                and bool(parsed.hostname)
                and not parsed.username
                and not parsed.password
            )
        except ValueError:
            return False

    def search(self, query, max_results=5):

        collected = []
        seen = set()

        for provider in self.providers:
            try:
                results = DDGS(
                    timeout=self.timeout
                ).text(
                    query,
                    max_results=max_results,
                    backend=provider
                )

                for result in results:

                    url = (result.get("href") or "").strip()

                    if not self.is_valid_url(url):
                        continue

                    if url in seen:
                        continue

                    seen.add(url)

                    collected.append({
                        "title": result.get("title") or "",
                        "url": url,
                        "snippet": result.get("body") or "",
                        "domain": urlparse(url).hostname,
                        "provider": provider,
                        "query": query,
                        "retrieved_at": datetime.now(
                            timezone.utc
                        ).isoformat()
                    })

                    if len(collected) >= max_results:
                        return collected

            except Exception as error:
                logger.warning(
                    "%s search failed: %s",
                    provider,
                    type(error).__name__
                )

        return collected

    def search_multiple(self, queries, max_results=5):

        collected = []
        seen = set()

        for query in queries:

            results = self.search(query, max_results)

            for result in results:

                if result["url"] in seen:
                    continue

                seen.add(result["url"])
                collected.append(result)

                if len(collected) >= max_results:
                    return collected

        return collected

    def search_job_description(self, company, role):

        queries = [
            f"{company} {role} job description",
            f"{company} {role} careers",
            f"{company} {role} job opening"
        ]

        return self.search_multiple(queries)

    def search_interview_experiences(self, company, role):

        queries = [
            f"{company} {role} interview experience",
            f"{company} {role} interview site:geeksforgeeks.org",
            f"{company} {role} interview site:glassdoor.com",
            f"{company} {role} interview site:ambitionbox.com"
        ]

        return self.search_multiple(queries)

    def search_required_skills(self, company, role):

        queries = [
            f"{company} {role} required skills",
            f"{company} {role} qualifications"
        ]

        return self.search_multiple(queries)

    def collect_company_context(self, company, role):

        with ThreadPoolExecutor(max_workers=3) as executor:

            jd_future = executor.submit(
                self.search_job_description, company, role
            )

            interview_future = executor.submit(
                self.search_interview_experiences, company, role
            )

            skills_future = executor.submit(
                self.search_required_skills, company, role
            )

            return {
                "company": company,
                "role": role,
                "job_descriptions": jd_future.result(),
                "interview_experiences": interview_future.result(),
                "required_skills": skills_future.result()
            }


web_search_service = WebSearchService()
