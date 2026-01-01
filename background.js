const PROMPTS_KEY = "prompts";

async function getStoredPrompts() {
  const { [PROMPTS_KEY]: prompts = [] } = await chrome.storage.local.get(PROMPTS_KEY);
  return prompts;
}

async function savePrompt(prompt) {
  const prompts = await getStoredPrompts();
  const existingIndex = prompts.findIndex((item) => item.id === prompt.id);

  if (existingIndex >= 0) {
    prompts[existingIndex] = { ...prompts[existingIndex], ...prompt };
  } else {
    prompts.unshift(prompt);
  }

  await chrome.storage.local.set({ [PROMPTS_KEY]: prompts });
  return prompts;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    if (message?.type === "savePrompt") {
      const prompts = await savePrompt(message.payload);
      sendResponse({ ok: true, prompts });
      return;
    }

    if (message?.type === "getPrompts") {
      const prompts = await getStoredPrompts();
      sendResponse({ ok: true, prompts });
      return;
    }

    if (message?.type === "clearPrompts") {
      await chrome.storage.local.remove(PROMPTS_KEY);
      sendResponse({ ok: true, prompts: [] });
      return;
    }

    sendResponse({ ok: false, error: "Unknown message type" });
  })();

  return true;
});

