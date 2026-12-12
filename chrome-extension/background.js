const blockedDomains = ["youtube.com", "instagram.com", "facebook.com", "x.com", "twitter.com", "reddit.com"];

function minutes(value) {
  const parts = value.split(":").map(Number);
  return parts[0] * 60 + parts[1];
}

function decodeFields(fields = {}) {
  const output = {};
  for (const [key, value] of Object.entries(fields)) {
    if ("stringValue" in value) output[key] = value.stringValue;
    else if ("booleanValue" in value) output[key] = value.booleanValue;
    else if ("integerValue" in value) output[key] = Number(value.integerValue);
  }
  return output;
}

async function syncFocus() {
  const config = await chrome.storage.local.get(["projectId", "apiKey"]);
  if (!config.projectId || !config.apiKey) {
    await chrome.storage.local.set({
      focusState: { isActiveStudyNow: false, currentTopic: "", blockStart: "", blockEnd: "", blockedDomains, strictMode: true },
    });
    return;
  }

  const base = `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents`;
  try {
    let remoteFocus = null;
    try {
      const focusResponse = await fetch(`${base}/focus_state/current?key=${config.apiKey}`);
      if (focusResponse.ok) {
        const focusPayload = await focusResponse.json();
        remoteFocus = decodeFields(focusPayload.fields || {});
      }
    } catch (error) {
      remoteFocus = null;
    }

    const scheduleResponse = await fetch(`${base}/daily_schedule?pageSize=500&key=${config.apiKey}`);
    if (!scheduleResponse.ok) throw new Error("Firestore schedule request failed");
    const schedulePayload = await scheduleResponse.json();
    const schedule = (schedulePayload.documents || []).map((item) => ({
      id: item.name.split("/").pop(),
      ...decodeFields(item.fields),
    }));

    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    const time = now.getHours() * 60 + now.getMinutes();
    const active = schedule.find((block) =>
      block.date === date &&
      block.blockType === "study" &&
      minutes(block.startTime) <= time &&
      time < minutes(block.endTime),
    );

    const youtubeBlock = schedule.find((block) =>
      block.date === date &&
      block.blockType === "youtube" &&
      minutes(block.startTime) <= time &&
      time < minutes(block.endTime),
    );

    const activeBySchedule = Boolean(active && !youtubeBlock);
    const activeFromFocus = remoteFocus?.isActiveStudyNow === true;
    const focusActive = activeFromFocus || activeBySchedule;
    await chrome.storage.local.set({
      focusState: {
        isActiveStudyNow: focusActive,
        currentTopic: remoteFocus?.currentTopic || active?.taskTitle || "",
        blockStart: remoteFocus?.blockStart || active?.startTime || "",
        blockEnd: remoteFocus?.blockEnd || active?.endTime || "",
        blockedDomains,
        strictMode: true,
      },
    });
  } catch (error) {
    await chrome.storage.local.set({ focusSyncError: String(error) });
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("examos-focus-sync", { periodInMinutes: 0.083 });
  syncFocus();
});
chrome.runtime.onStartup.addListener(syncFocus);
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "examos-focus-sync") syncFocus();
});
syncFocus();
