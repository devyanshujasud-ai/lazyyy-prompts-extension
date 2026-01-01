const MESSAGE_SELECTOR =
  '[data-message-author-role="user"], div[data-message-id][data-message-author-role], article[data-message-id][data-message-author-role]';
const ID_ATTR = "data-lpe-id";
const processedIds = new Set();

function getMessageNodes(root = document) {
  return Array.from(root.querySelectorAll(MESSAGE_SELECTOR));
}

function ensureId(node) {
  if (node.hasAttribute(ID_ATTR)) {
    return node.getAttribute(ID_ATTR);
  }

  const existingId =
    node.getAttribute("data-message-id") ||
    node.getAttribute("data-testid") ||
    node.id;

  const id = existingId || `lpe-${crypto.randomUUID?.() || Date.now()}`;
  node.setAttribute(ID_ATTR, id);
  return id;
}

function getPromptFromNode(node) {
  const role = node.getAttribute("data-message-author-role");
  if (role && role !== "user") {
    return null;
  }

  const body =
    node.querySelector(".markdown") ||
    node.querySelector("div[data-message-author-role='user']") ||
    node;

  const text = body?.textContent?.trim();
  if (!text) {
    return null;
  }

  const id = ensureId(node);
  if (processedIds.has(id)) {
    return null;
  }

  processedIds.add(id);

  return {
    id,
    text,
    capturedAt: Date.now()
  };
}

async function savePrompt(prompt) {
  try {
    await chrome.runtime.sendMessage({
      type: "savePrompt",
      payload: prompt
    });
  } catch (err) {
    console.warn("Lazy Prompts: failed to save prompt", err);
  }
}

function scanExistingMessages() {
  getMessageNodes().forEach((node) => {
    const prompt = getPromptFromNode(node);
    if (prompt) {
      savePrompt(prompt);
    }
  });
}

function setupObserver() {
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (!(node instanceof HTMLElement)) {
          return;
        }

        if (node.matches?.(MESSAGE_SELECTOR)) {
          const prompt = getPromptFromNode(node);
          if (prompt) {
            savePrompt(prompt);
          }
          return;
        }

        getMessageNodes(node).forEach((child) => {
          const prompt = getPromptFromNode(child);
          if (prompt) {
            savePrompt(prompt);
          }
        });
      });
    });
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

function scrollToPrompt(id) {
  const node =
    document.querySelector(`[${ID_ATTR}="${CSS.escape(id)}"]`) ||
    document.querySelector(`[data-message-id="${CSS.escape(id)}"]`);

  if (node) {
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    node.classList.add("lpe-highlight");
    setTimeout(() => node.classList.remove("lpe-highlight"), 1500);
  }
}

function injectStyles() {
  const style = document.createElement("style");
  style.textContent = `
    .lpe-highlight {
      outline: 2px solid #a855f7;
      border-radius: 6px;
      transition: outline 0.3s ease;
    }
  `;
  document.head.appendChild(style);
}

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "scrollToPrompt" && message.id) {
    scrollToPrompt(message.id);
  }
});

injectStyles();
scanExistingMessages();
setupObserver();

