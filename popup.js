const listEl = document.getElementById("prompt-list");
const emptyStateEl = document.getElementById("empty-state");
const refreshBtn = document.getElementById("refresh-btn");
const clearBtn = document.getElementById("clear-btn");

async function sendMessage(type, payload) {
  const response = await chrome.runtime.sendMessage({ type, payload });
  if (!response?.ok) {
    throw new Error(response?.error || "Unknown error");
  }
  return response.prompts ?? [];
}

async function loadPrompts() {
  toggleLoading(true);
  try {
    const prompts = await sendMessage("getPrompts");
    renderPrompts(prompts);
  } catch (err) {
    renderError(err);
  } finally {
    toggleLoading(false);
  }
}

function renderPrompts(prompts) {
  listEl.innerHTML = "";
  if (!prompts.length) {
    emptyStateEl.hidden = false;
    return;
  }

  emptyStateEl.hidden = true;

  prompts.forEach((prompt) => {
    const item = document.createElement("li");
    item.className = "prompt-card";
    item.dataset.promptId = prompt.id;

    const text = document.createElement("div");
    text.className = "prompt-text";
    text.textContent = prompt.text;

    const meta = document.createElement("div");
    meta.className = "prompt-meta";
    meta.textContent = new Date(prompt.capturedAt).toLocaleString();

    item.append(text, meta);
    item.addEventListener("click", () => scrollToPrompt(prompt.id));
    listEl.appendChild(item);
  });
}

function renderError(err) {
  emptyStateEl.hidden = false;
  emptyStateEl.textContent = `Failed to load prompts: ${err.message}`;
}

function toggleLoading(isLoading) {
  refreshBtn.disabled = isLoading;
  clearBtn.disabled = isLoading;
}

async function findChatGptTab() {
  const tabs = await chrome.tabs.query({ currentWindow: true });
  return (
    tabs.find((tab) => tab.url?.includes("chat.openai.com") || tab.url?.includes("chatgpt.com")) ||
    tabs.find((tab) => tab.active)
  );
}

async function scrollToPrompt(id) {
  if (!id) return;

  const tab = await findChatGptTab();
  if (!tab?.id) {
    emptyStateEl.hidden = false;
    emptyStateEl.textContent = "Open ChatGPT to scroll to a prompt.";
    return;
  }

  await chrome.tabs.sendMessage(tab.id, { type: "scrollToPrompt", id });
  window.close();
}

async function clearPrompts() {
  toggleLoading(true);
  try {
    const prompts = await sendMessage("clearPrompts");
    renderPrompts(prompts);
  } catch (err) {
    renderError(err);
  } finally {
    toggleLoading(false);
  }
}

refreshBtn.addEventListener("click", loadPrompts);
clearBtn.addEventListener("click", clearPrompts);

loadPrompts();

