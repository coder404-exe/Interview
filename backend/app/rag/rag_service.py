import chromadb
import re
import uuid
import hashlib

from threading import Lock

from chromadb.utils.embedding_functions import (
    ONNXMiniLM_L6_V2
)


class RAGService:

    def __init__(self):

        self.client = chromadb.EphemeralClient()
        self.embedding_model = ONNXMiniLM_L6_V2()

        self.chunk_size = 120
        self.chunk_overlap = 25

    def clean_text(self, text):

        return re.sub(
            r"\s+", " ", text
        ).strip()

    def chunk_text(self, text):

        text = self.clean_text(text)
        words = text.split()

        chunks = []
        step = self.chunk_size - self.chunk_overlap

        for start in range(0, len(words), step):

            chunk = words[
                start:start + self.chunk_size
            ]

            if chunk:
                chunks.append(" ".join(chunk))

            if start + self.chunk_size >= len(words):
                break

        return chunks

    def create_session(self):

        session_id = uuid.uuid4().hex

        self.client.create_collection(
            name=f"interview_{session_id}",
            embedding_function=self.embedding_model,
            metadata={"hnsw:space": "cosine"}
        )

        return session_id

    def get_collection(self, session_id):

        return self.client.get_collection(
            name=f"interview_{session_id}",
            embedding_function=self.embedding_model
        )

    def add_document(
        self,
        session_id,
        text,
        source_type,
        title="",
        url=""
    ):

        collection = self.get_collection(session_id)

        chunks = self.chunk_text(text)

        if not chunks:
            return 0

        ids = []
        metadata = []

        for index, chunk in enumerate(chunks):

            identifier = hashlib.sha256(
                f"{source_type}|{title}|{url}|{index}|{chunk}".encode()
            ).hexdigest()

            ids.append(identifier)

            metadata.append({
                "source_type": source_type,
                "title": title,
                "url": url,
                "chunk_index": index
            })

        collection.upsert(
            ids=ids,
            documents=chunks,
            metadatas=metadata
        )

        return len(chunks)

    def retrieve(self, session_id, query, top_k=5):

        collection = self.get_collection(session_id)

        count = collection.count()

        if count == 0:
            return []

        results = collection.query(
            query_texts=[query],
            n_results=min(max(1, top_k), count)
        )

        retrieved = []

        for i, document in enumerate(
            results["documents"][0]
        ):

            distance = results["distances"][0][i]

            retrieved.append({
                "text": document,
                "similarity": round(
                    1 - distance, 4
                ),
                "metadata": results["metadatas"][0][i]
            })

        return retrieved

    def build_context(
        self,
        session_id,
        query,
        top_k=5
    ):

        results = self.retrieve(
            session_id, query, top_k
        )

        sections = []

        for i, result in enumerate(results, 1):

            metadata = result["metadata"]

            sections.append(
                f"Source {i}\n"
                f"Type: {metadata['source_type']}\n"
                f"Title: {metadata['title']}\n"
                f"URL: {metadata['url']}\n"
                f"Content: {result['text']}"
            )

        return "\n\n".join(sections)

    def delete_session(self, session_id):

        self.client.delete_collection(
            name=f"interview_{session_id}"
        )


_rag_service = None
_service_lock = Lock()


def get_rag_service():

    global _rag_service

    with _service_lock:

        if _rag_service is None:
            _rag_service = RAGService()

        return _rag_service
