chrome.storage.local.get(["projectId", "apiKey"], (data) => {
  document.getElementById("projectId").value = data.projectId || "";
  document.getElementById("apiKey").value = data.apiKey || "";
});

document.getElementById("save").addEventListener("click", () => {
  const projectId = document.getElementById("projectId").value.trim();
  const apiKey = document.getElementById("apiKey").value.trim();
  chrome.storage.local.set({ projectId, apiKey }, () => {
    document.getElementById("status").textContent = "Saved. Sync will start immediately.";
    chrome.runtime.reload();
  });
});
