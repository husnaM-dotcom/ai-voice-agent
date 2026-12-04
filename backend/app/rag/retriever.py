from backend.app.rag.vector_store import collection
from backend.app.rag.embeddings import client

try:
    _ALL_POLICY_DOCS = collection.get().get("documents") or []
except Exception:
    _ALL_POLICY_DOCS = []


def retrieve_relevant_chunks(question, top_k=3):
    if _ALL_POLICY_DOCS:
        return _ALL_POLICY_DOCS

    result = client.models.embed_content(
        model="gemini-embedding-001",
        contents=question,
        config={
            "task_type": "RETRIEVAL_QUERY"
        }
    )

    question_embedding = result.embeddings[0].values

    search_results = collection.query(
        query_embeddings=[question_embedding],
        n_results=top_k
    )

    documents = search_results["documents"][0]
    distances = search_results["distances"][0]

    return [
        document
        for document, distance in zip(documents, distances)
        if distance <= 0.65
    ]
