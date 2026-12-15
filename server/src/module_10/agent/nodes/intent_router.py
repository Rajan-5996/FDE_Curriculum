"""Intent router node: Laya picks the intent, and with it the skill and the tool list.

The skill comes from config/intent.config, the tool list from config/tool_registry.config. Both are
put in the state for the worker.
"""

from module_10.agent.config import load_intent_config, load_tool_registry_config
from module_10.agent.core.state import AgentState
from module_10.agent.inference import models
from module_10.agent.skills import load_skill

CONFIG = load_intent_config()
TOOLS_BY_INTENT = load_tool_registry_config(intents=set(CONFIG.intents)).tools
SKILL_PROMPTS = {name: load_skill(name) for name in set(CONFIG.skills.values())}


async def intent_router(state: AgentState) -> dict:
    choice = await models.require_laya().choose(state["user_message"], CONFIG.question, CONFIG.intents)
    intent = choice.label if choice.confidence >= CONFIG.min_confidence else CONFIG.fallback_intent
    skill = CONFIG.skills.get(intent, "")
    return {
        "intent": intent,
        "intent_confidence": choice.confidence,
        "intent_scores": choice.probabilities,
        "skill": skill,
        "skill_prompt": SKILL_PROMPTS.get(skill, ""),
        "tools": TOOLS_BY_INTENT.get(intent, []),
    }
