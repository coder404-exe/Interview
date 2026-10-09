import httpx
import re
from bs4 import BeautifulSoup
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser
from datetime import datetime, timezone


class DocumentExtractor:

    def __init__(self):
        self.user_agent = "InterviewAIResearchBot/1.0"
        self.timeout = 10

        # Enable domains only after reviewing their usage terms.
        self.approved_domains = set()

    def extract(self, url):

        result = {
            "url": url,
            "title": "",
            "text": "",
            "status": "failed",
            "source_type": "webpage",
            "retrieved_at": datetime.now(
                timezone.utc
            ).isoformat()
        }

        try:
            parsed = urlsplit(url)

            if (
                parsed.scheme != "https"
                or not parsed.hostname
                or parsed.username
                or parsed.password
                or parsed.port not in (None, 443)
            ):
                result["reason"] = "Invalid URL"
                return result

            if parsed.hostname not in self.approved_domains:
                result["reason"] = "Domain not approved"
                return result

            with httpx.Client(
                headers={"User-Agent": self.user_agent},
                timeout=self.timeout,
                follow_redirects=False,
                trust_env=False
            ) as client:

                robots_url = (
                    f"{parsed.scheme}://"
                    f"{parsed.netloc}/robots.txt"
                )

                robots = client.get(robots_url)

                if robots.status_code == 200:
                    parser = RobotFileParser()
                    parser.parse(robots.text.splitlines())

                    if not parser.can_fetch(
                        self.user_agent, url
                    ):
                        result["reason"] = "Robots restriction"
                        return result

                elif robots.status_code not in (404, 410):
                    result["reason"] = "Robots policy unavailable"
                    return result

                with client.stream("GET", url) as response:

                    if response.status_code != 200:
                        result["reason"] = (
                            f"HTTP {response.status_code}"
                        )
                        return result

                    if "text/html" not in response.headers.get(
                        "content-type", ""
                    ):
                        result["reason"] = "Unsupported content"
                        return result

                    content = bytearray()

                    for chunk in response.iter_bytes():
                        content.extend(chunk)

                        if len(content) > 2_000_000:
                            result["reason"] = "Page too large"
                            return result

            soup = BeautifulSoup(
                bytes(content), "html.parser"
            )

            result["title"] = (
                soup.title.get_text(strip=True)
                if soup.title else ""
            )

            for tag in soup([
                "script", "style", "nav",
                "footer", "header", "aside",
                "noscript", "iframe", "form"
            ]):
                tag.decompose()

            main = (
                soup.find("article")
                or soup.find("main")
                or soup.body
                or soup
            )

            text = main.get_text(" ", strip=True)
            text = re.sub(r"\s+", " ", text).strip()

            if "liquid error:" in text.lower():
                result["reason"] = "Page contains template errors"
                return result

            if len(text) < 300:
                result["reason"] = "Insufficient content"
                return result

            result["text"] = text[:20000]
            result["status"] = "success"
            result["characters"] = len(result["text"])

        except Exception as error:
            result["reason"] = type(error).__name__

        return result


document_extractor = DocumentExtractor()
