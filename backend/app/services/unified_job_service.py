
import time

from .job_discovery_service import job_discovery_service
from .jsearch_service import jsearch_service


class UnifiedJobService:

    COMPANIES = {
        "IT Services": [
            "TCS",
            "Infosys",
            "Wipro",
            "Capgemini",
            "Accenture",
            "Cognizant",
            "HCLTech",
            "Tech Mahindra",
            "LTIMindtree",
            "Persistent Systems"
        ],

        "Technology": [
            "Google",
            "Microsoft",
            "Amazon",
            "NVIDIA",
            "Apple",
            "Meta",
            "Oracle",
            "IBM"
        ],

        "Banking and Finance": [
            "Barclays",
            "Goldman Sachs",
            "JPMorgan Chase",
            "Morgan Stanley"
        ],

        "Product and AI": [
            "Anthropic",
            "Databricks",
            "Cloudflare",
            "Stripe",
            "Coinbase",
            "Figma",
            "Discord",
            "Palantir"
        ]
    }

    def __init__(self):

        self.direct_companies = {
            item["name"].casefold(): item
            for item in job_discovery_service.get_companies()
        }

    def get_companies(self):

        companies = []

        for category, names in self.COMPANIES.items():

            for name in names:

                direct = self.direct_companies.get(
                    name.casefold()
                )

                companies.append({
                    "name": name,
                    "category": category,
                    "provider": (
                        direct["provider"]
                        if direct
                        else "jsearch"
                    )
                })

        return {
            "total_companies": len(companies),
            "companies": companies,
            "custom_company_supported": True,
            "general_interview_supported": True
        }

    def get_provider(self, company):

        direct = self.direct_companies.get(
            company.strip().casefold()
        )

        return (
            direct["provider"]
            if direct
            else "jsearch"
        )

    def get_jobs(
        self,
        company,
        search="",
        location="India",
        country="in",
        limit=50,
        offset=0,
        refresh=False
    ):

        start = time.perf_counter()

        company = company.strip()
        search = search.strip()
        location = location.strip()

        if not company:
            raise ValueError(
                "Company name is required."
            )

        limit = max(1, min(int(limit), 200))
        offset = max(0, int(offset))

        provider = self.get_provider(company)

        if provider in ("greenhouse", "lever"):

            result = job_discovery_service.get_jobs(
                company=company,
                search=search,
                location=location,
                limit=limit,
                offset=offset,
                refresh=refresh
            )

            jobs = []

            for job in result["jobs"]:

                jobs.append({
                    "id": str(job["id"]),
                    "company": job["company"],
                    "title": job["title"].strip(),
                    "location": job["location"],
                    "url": job["url"],
                    "provider": provider,
                    "vacancy_status": (
                        "listed_on_company_job_board"
                    ),
                    "jd_status": "available_on_selection"
                })

            total_jobs = result["total_jobs"]
            matching_jobs = result["matching_jobs"]

        else:

            result = jsearch_service.get_jobs(
                company=company,
                search=search,
                location=location,
                country=country,
                refresh=refresh
            )

            all_jobs = result["jobs"]

            jobs = []

            for job in all_jobs[offset:offset + limit]:

                jobs.append({
                    "id": str(job["id"]),
                    "company": job["company"],
                    "title": job["title"].strip(),
                    "location": job["location"],
                    "url": job["url"],
                    "provider": "jsearch",
                    "vacancy_status": (
                        "aggregator_reported"
                    ),
                    "jd_status": job["jd_status"],
                    "posted_at": job.get("posted_at"),
                    "salary_min": job.get("salary_min"),
                    "salary_max": job.get("salary_max"),
                    "salary_currency": job.get(
                        "salary_currency"
                    ),
                    "salary_period": job.get(
                        "salary_period"
                    )
                })

            # Aggregator search does not establish the
            # total number of vacancies at a company.

            total_jobs = None
            matching_jobs = len(all_jobs)

        return {
            "company": company,
            "provider": provider,
            "total_jobs": total_jobs,
            "matching_jobs": matching_jobs,
            "returned_jobs": len(jobs),
            "jobs": jobs,
            "limit": limit,
            "offset": offset,
            "cache_hit": result["cache_hit"],
            "retrieved_at": result["retrieved_at"],
            "manual_jd_available": True,
            "execution_time": round(
                time.perf_counter() - start,
                3
            )
        }

    def get_job_description(
        self,
        company,
        job_id
    ):

        start = time.perf_counter()

        company = company.strip()
        job_id = str(job_id).strip()

        if not company or not job_id:

            raise ValueError(
                "Company and job ID are required."
            )

        provider = self.get_provider(company)

        if provider in ("greenhouse", "lever"):

            result = (
                job_discovery_service.get_job_description(
                    company=company,
                    job_id=job_id
                )
            )

            vacancy_status = (
                "listed_on_company_job_board"
            )

        else:

            result = jsearch_service.get_job_description(
                company=company,
                job_id=job_id
            )

            vacancy_status = "aggregator_reported"

        return {
            "id": str(result["id"]),
            "company": result["company"],
            "title": result["title"].strip(),
            "location": result["location"],
            "description": result["description"],
            "description_length": len(
                result["description"]
            ),
            "source_url": result["source_url"],
            "provider": provider,
            "jd_status": result["jd_status"],
            "vacancy_status": vacancy_status,
            "retrieved_at": result["retrieved_at"],
            "execution_time": round(
                time.perf_counter() - start,
                3
            )
        }


unified_job_service = UnifiedJobService()
