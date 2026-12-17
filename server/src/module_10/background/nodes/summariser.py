"""summariser node: turns the new conversation, plus what rag found, into a short summary."""

from langchain_core.messages import HumanMessage, SystemMessage

from module_10.background.core.state import MemoryState

SYSTEM = """You summarise a customer's support conversation for a long-term memory.
Write at most 120 words. Keep: what the customer wanted, what was decided or done, anything still open,
and stated preferences (language, tone, how they want to be contacted).
Leave out: emails, phone numbers, card or bank details, addresses, and order or refund statuses and amounts
(those are always read live from the systems, so they go stale).
Output only the summary."""


def make_summariser_node(llm):
    async def summariser(state: MemoryState) -> dict:
        earlier = "\n".join(f"- {p}" for p in state.get("passages", [])) or "(nothing)"
        prompt = f"Earlier notes:\n{earlier}\n\nNew conversation:\n{state['conversation']}"
        reply = await llm.ainvoke([SystemMessage(SYSTEM), HumanMessage(prompt)])
        text = reply.content if isinstance(reply.content, str) else str(reply.content)
        return {"summary": text.strip()}

    return summariser
