"""Embeddings & revision-isolated vector store package."""
from .vector_store import (
    RevisionVectorIndex,
    chunk_repository_files,
    compute_deterministic_embedding,
)

__all__ = [
    "RevisionVectorIndex",
    "chunk_repository_files",
    "compute_deterministic_embedding",
]
