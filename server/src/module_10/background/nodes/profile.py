"""profile node: updates the customer's profile from the summary. Its output is what gets saved."""

from langchain_core.messages import HumanMessage, SystemMessage

from module_10.background.core.schemas import Profile
from module_10.background.core.state import MemoryState

SYSTEM = """You maintain a customer profile. You get the current profile and a summary of new conversation,
and return the updated profile.
- Change, do not append: if a preference changed, replace the old value; drop things that are no longer true.
- Keep `summary` to at most 120 words and `recurring_issues` to at most 5 short items.
- Only record what the customer said or clearly showed. Do not guess.
- Never include emails, phone numbers, card or bank details, addresses, or order and refund statuses or amounts."""


def make_profile_node(llm):
    structured = llm.with_structured_output(Profile)

    async def profile(state: MemoryState) -> dict:
        current = Profile.model_validate(state.get("profile") or {})
        prompt = (
            f"Current profile:\n{current.model_dump_json(indent=2)}\n\n"
            f"Summary of new conversation:\n{state['summary']}"
        )
        updated: Profile = await structured.ainvoke([SystemMessage(SYSTEM), HumanMessage(prompt)])
        return {"new_profile": updated.model_dump()}

    return profile
