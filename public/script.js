const taskOrder = ["profile-setup", "bank-integration", "identity-verification"];

const stateStyles = {
  PENDING: "border-base-700/60 bg-base-900/85 text-base-100",
  IN_PROGRESS: "border-brand-400/30 bg-brand-400/12 text-brand-100",
  COMPLETED: "border-brand-300/35 bg-brand-300/12 text-base-100",
  FAILED: "border-accent-400/35 bg-accent-400/14 text-accent-100"
};

let merchantState = null;
let pendingRollback = null;

function isMerchantView() {
  return Boolean(document.getElementById("task-list"));
}

function isAdminView() {
  return Boolean(document.getElementById("admin-merchant-list"));
}

function getMerchantId() {
  return document.getElementById("merchant-select")?.value || "merchant-a";
}

async function readJson(url, options = {}) {
  const response = await fetch(url, options);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "Request failed." }));
    throw new Error(error.error || "Request failed.");
  }

  return response.json();
}

function getNextTaskAction(task) {
  if (task.status === "COMPLETED") {
    return { label: "Completed", disabled: true, nextStatus: "COMPLETED" };
  }

  if (task.status === "FAILED") {
    return { label: "Retry Task", disabled: false, nextStatus: "IN_PROGRESS" };
  }

  if (task.status === "IN_PROGRESS") {
    return { label: "Mark Complete", disabled: false, nextStatus: "COMPLETED" };
  }

  return { label: "Start Task", disabled: false, nextStatus: "IN_PROGRESS" };
}

function renderStatusBanner() {
  const banner = document.getElementById("status-banner");

  if (!banner || !merchantState) {
    return;
  }

  if (merchantState.status === "ACTIVATED") {
    banner.className = "mt-5 rounded-2xl border border-brand-300/30 bg-brand-300/12 px-4 py-3 text-sm text-brand-100";
    banner.textContent = "All milestones are complete. This merchant is fully activated.";
    return;
  }

  if (merchantState.status === "BLOCKED") {
    banner.className = "mt-5 rounded-2xl border border-accent-400/35 bg-accent-400/14 px-4 py-3 text-sm text-accent-100";
    banner.textContent = "A task is blocked or failed. Technical support can now see this merchant in the visibility queue.";
    return;
  }

  banner.className = "mt-5 rounded-2xl border border-brand-400/30 bg-brand-400/12 px-4 py-3 text-sm text-brand-100";
  banner.textContent = "Keep moving through the next milestone. Your progress updates instantly while we sync in the background.";
}

function renderMerchantHud() {
  if (!merchantState) {
    return;
  }

  document.getElementById("merchant-name").textContent = merchantState.name;
  document.getElementById("progress-label").textContent = `${merchantState.percentComplete}%`;
  document.getElementById("progress-bar").style.width = `${merchantState.percentComplete}%`;
  renderStatusBanner();
}

function taskMeta(taskId) {
  const index = taskOrder.indexOf(taskId);

  return {
    route: index === 0 ? "profile-details" : index === 1 ? "bank-link" : "identity-check",
    primaryLabel: index === 0 ? "Complete Profile" : index === 1 ? "Link Bank" : "Verify Identity"
  };
}

function renderTaskList() {
  const taskList = document.getElementById("task-list");

  if (!taskList || !merchantState) {
    return;
  }

  taskList.innerHTML = "";

  merchantState.tasks.forEach((task, index) => {
    const action = getNextTaskAction(task);
    const meta = taskMeta(task.id);
    const card = document.createElement("article");
    card.className = `rounded-3xl border p-6 shadow-xl backdrop-blur ${stateStyles[task.status] || stateStyles.PENDING}`;

    card.innerHTML = `
      <div class="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div class="max-w-2xl">
          <div class="flex items-center gap-3">
            <span class="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-950/50 text-sm font-semibold text-white">${index + 1}</span>
            <div>
              <p class="text-xs uppercase tracking-[0.2em] text-base-200/65">Milestone</p>
              <h3 class="text-xl font-semibold">${task.title}</h3>
            </div>
          </div>
          <p class="mt-4 text-sm leading-6 text-base-200/88">${task.description}</p>
          <div class="mt-4 flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.15em]">
            <span class="rounded-full border border-base-700 bg-base-950/25 px-3 py-2">${task.status}</span>
            <span class="rounded-full border border-base-700 bg-base-950/25 px-3 py-2">Attempts ${task.attemptCount}</span>
            <span class="rounded-full border border-base-700 bg-base-950/25 px-3 py-2">Route ${meta.route}</span>
          </div>
        </div>
        <div class="flex min-w-60 flex-col gap-3">
          <button data-task-action="${task.id}" class="rounded-2xl bg-brand-500 px-4 py-3 text-sm font-medium text-white transition hover:bg-brand-400 disabled:cursor-not-allowed disabled:bg-base-800 disabled:text-base-200/50 disabled:opacity-100" ${action.disabled ? "disabled" : ""}>
            ${action.disabled ? "Completed" : action.label === "Start Task" ? meta.primaryLabel : action.label}
          </button>
          <button data-task-help="${task.id}" class="rounded-2xl border border-accent-400/35 bg-accent-400/12 px-4 py-3 text-sm font-medium text-accent-100 transition hover:bg-accent-400/20">
            Get Help
          </button>
          <p class="text-xs text-base-200/75">Last updated ${new Date(task.updatedAt).toLocaleString()}</p>
        </div>
      </div>
    `;

    taskList.appendChild(card);
  });
}

function computePercent(tasks) {
  const completed = tasks.filter((task) => task.status === "COMPLETED").length;
  return Math.round((completed / tasks.length) * 100);
}

function computeMerchantStatus(tasks) {
  if (tasks.every((task) => task.status === "COMPLETED")) {
    return "ACTIVATED";
  }

  if (tasks.some((task) => task.status === "FAILED")) {
    return "BLOCKED";
  }

  return "ACTIVE";
}

function snapshotState() {
  return JSON.parse(JSON.stringify(merchantState));
}

function updateFallbackContact(message) {
  const panel = document.getElementById("fallback-contact");

  if (!panel || !merchantState) {
    return;
  }

  panel.innerHTML = `
    <p class="font-medium text-white">${message}</p>
    <p class="mt-2 text-base-200/85">Email: ${merchantState.supportEmail}</p>
    <p class="mt-1 text-base-200/85">Phone: ${merchantState.supportPhone}</p>
  `;
}

async function syncTask(taskId, nextStatus) {
  const previous = snapshotState();
  const task = merchantState.tasks.find((entry) => entry.id === taskId);
  const meta = taskMeta(taskId);

  pendingRollback = previous;
  task.status = nextStatus;
  task.updatedAt = new Date().toISOString();
  task.attemptCount += 1;
  task.routeHistory.push({
    route: meta.route,
    at: new Date().toISOString()
  });

  merchantState.percentComplete = computePercent(merchantState.tasks);
  merchantState.status = computeMerchantStatus(merchantState.tasks);
  renderMerchantHud();
  renderTaskList();

  try {
    const result = await readJson(`/api/merchant/${merchantState.id}/task/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus,
        route: meta.route,
        incrementAttempt: true
      })
    });

    merchantState = result.merchant;
    pendingRollback = null;
    renderMerchantHud();
    renderTaskList();
  } catch (error) {
    merchantState = previous;
    pendingRollback = null;
    renderMerchantHud();
    renderTaskList();
    updateFallbackContact(`We could not save this step right now. Please try again or contact support directly. (${error.message})`);
  }
}

async function sendHelp(taskId) {
  const task = merchantState.tasks.find((entry) => entry.id === taskId);

  try {
    const result = await readJson("/api/alerts/stuck", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        merchantId: merchantState.id,
        taskId,
        attemptCount: task.attemptCount,
        routeHistory: task.routeHistory,
        timestamp: new Date().toISOString()
      })
    });

    merchantState = result.merchant;
    renderMerchantHud();
    renderTaskList();
    updateFallbackContact(`Support has been notified for ${task.title}. A technical follow-up is now visible in admin operations.`);
  } catch (error) {
    updateFallbackContact(`The help signal could not be sent. Contact support directly so activation can continue. (${error.message})`);
  }
}

async function loadMerchant() {
  const merchant = await readJson(`/api/merchant/${getMerchantId()}`);
  merchantState = merchant;
  renderMerchantHud();
  renderTaskList();
  updateFallbackContact("Support details stand by here if the backend becomes unavailable.");
}

function wireMerchantEvents() {
  document.getElementById("merchant-select")?.addEventListener("change", () => {
    loadMerchant().catch((error) => updateFallbackContact(error.message));
  });

  document.addEventListener("click", (event) => {
    const actionTaskId = event.target.getAttribute("data-task-action");
    const helpTaskId = event.target.getAttribute("data-task-help");

    if (actionTaskId) {
      const task = merchantState.tasks.find((entry) => entry.id === actionTaskId);
      const nextStatus = getNextTaskAction(task).nextStatus;
      syncTask(actionTaskId, nextStatus);
    }

    if (helpTaskId) {
      sendHelp(helpTaskId);
    }
  });
}

function renderAdminMerchants(data) {
  const container = document.getElementById("admin-merchant-list");
  container.innerHTML = "";

  data.merchants.forEach((merchant) => {
    const card = document.createElement("article");
    const isAttention = merchant.blocked || merchant.staleTasks.length > 0;
    card.className = `rounded-3xl border p-5 shadow-lg ${isAttention ? "border-accent-400/35 bg-accent-400/14" : "border-base-700/60 bg-base-900/85"}`;

    card.innerHTML = `
      <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div class="flex items-center gap-3">
            <h3 class="text-xl font-semibold">${merchant.name}</h3>
            <span class="rounded-full border border-base-700 bg-base-950/25 px-3 py-1 text-xs uppercase tracking-[0.2em]">${merchant.status}</span>
          </div>
          <p class="mt-3 text-sm text-base-200/80">Updated ${new Date(merchant.updatedAt).toLocaleString()}</p>
        </div>
        <div class="min-w-56">
          <div class="mb-2 flex items-center justify-between text-sm text-base-200/80">
            <span>Progress</span>
            <span>${merchant.percentComplete}%</span>
          </div>
          <div class="h-3 overflow-hidden rounded-full bg-base-800">
            <div class="h-full rounded-full bg-gradient-to-r from-brand-300 via-brand-400 to-cyan-400" style="width:${merchant.percentComplete}%"></div>
          </div>
        </div>
      </div>
      <div class="mt-4 grid gap-3">
        ${merchant.staleTasks.length ? merchant.staleTasks.map((task) => `
          <div class="rounded-2xl border border-base-700 bg-base-950/45 px-4 py-3 text-sm text-base-100">
            ${task.title} is stale with status ${task.status}. Attempts ${task.attemptCount}.
          </div>
        `).join("") : '<div class="rounded-2xl border border-base-700 bg-base-950/35 px-4 py-3 text-sm text-base-200/80">No stale tasks beyond threshold.</div>'}
      </div>
    `;

    container.appendChild(card);
  });
}

function renderAlerts(data) {
  const container = document.getElementById("alerts-list");
  container.innerHTML = "";

  if (!data.openAlerts.length) {
    container.innerHTML = '<div class="rounded-2xl border border-base-700/60 bg-base-900/85 p-4 text-sm text-base-200/80">No stuck alerts yet.</div>';
    return;
  }

  data.openAlerts.forEach((alert) => {
    const item = document.createElement("article");
    item.className = "rounded-2xl border border-accent-400/35 bg-accent-400/14 p-4 text-sm text-accent-100";
    item.innerHTML = `
      <h3 class="font-semibold">${alert.merchantName}</h3>
      <p class="mt-2">${alert.taskTitle} needs help. Attempts ${alert.attemptCount}.</p>
      <p class="mt-2 text-accent-100/85">Latest route: ${alert.routeHistory?.length ? alert.routeHistory[alert.routeHistory.length - 1].route : "unknown"}</p>
      <p class="mt-2 text-accent-100/85">Triggered ${new Date(alert.timestamp).toLocaleString()}</p>
    `;
    container.appendChild(item);
  });
}

async function loadAdminVisibility() {
  const data = await readJson("/api/admin/visibility");
  document.getElementById("generated-at").textContent = `Generated ${new Date(data.generatedAt).toLocaleString()}`;
  document.getElementById("stale-threshold").textContent = `Flags tasks older than ${data.staleTaskThresholdMinutes} minutes.`;
  renderAdminMerchants(data);
  renderAlerts(data);
}

function wireAdminEvents() {
  document.getElementById("refresh-btn")?.addEventListener("click", () => {
    loadAdminVisibility().catch((error) => {
      document.getElementById("alerts-list").innerHTML = `<div class="rounded-2xl border border-base-700/60 bg-base-900/85 p-4 text-sm text-base-200/80">${error.message}</div>`;
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  if (isMerchantView()) {
    wireMerchantEvents();
    loadMerchant().catch((error) => updateFallbackContact(error.message));
  }

  if (isAdminView()) {
    wireAdminEvents();
    loadAdminVisibility().catch((error) => {
      document.getElementById("alerts-list").innerHTML = `<div class="rounded-2xl border border-base-700/60 bg-base-900/85 p-4 text-sm text-base-200/80">${error.message}</div>`;
    });
  }
});
