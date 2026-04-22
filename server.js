const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const DATA_PATH = path.join(__dirname, "data.json");
const STALE_TASK_MINUTES = Number(process.env.STALE_TASK_MINUTES || 30);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function readDb() {
  return JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
}

function writeDb(db) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(db, null, 2));
}

function findMerchant(db, merchantId) {
  return db.merchants.find((merchant) => merchant.id === merchantId);
}

function computeMerchantStatus(merchant) {
  const statuses = merchant.tasks.map((task) => task.status);

  if (statuses.every((status) => status === "COMPLETED")) {
    return "ACTIVATED";
  }

  if (statuses.includes("FAILED")) {
    return "BLOCKED";
  }

  if (statuses.includes("IN_PROGRESS")) {
    return "ACTIVE";
  }

  return "ACTIVE";
}

function buildMerchantView(merchant) {
  const completed = merchant.tasks.filter((task) => task.status === "COMPLETED").length;
  const percentComplete = Math.round((completed / merchant.tasks.length) * 100);

  return {
    ...merchant,
    percentComplete
  };
}

function minutesSince(isoDate) {
  return (Date.now() - new Date(isoDate).getTime()) / 60000;
}

app.get("/api/merchant/:id", (req, res) => {
  const db = readDb();
  const merchant = findMerchant(db, req.params.id);

  if (!merchant) {
    return res.status(404).json({ error: "Merchant not found." });
  }

  return res.json(buildMerchantView(merchant));
});

app.patch("/api/merchant/:id/task/:taskId", (req, res) => {
  const { status, route, incrementAttempt } = req.body;
  const validStatuses = ["PENDING", "IN_PROGRESS", "COMPLETED", "FAILED"];

  if (status && !validStatuses.includes(status)) {
    return res.status(400).json({ error: "Invalid task status." });
  }

  const db = readDb();
  const merchant = findMerchant(db, req.params.id);

  if (!merchant) {
    return res.status(404).json({ error: "Merchant not found." });
  }

  const task = merchant.tasks.find((entry) => entry.id === req.params.taskId);

  if (!task) {
    return res.status(404).json({ error: "Task not found." });
  }

  if (status) {
    task.status = status;
  }

  if (incrementAttempt) {
    task.attemptCount += 1;
  }

  if (route) {
    task.routeHistory.push({
      route,
      at: new Date().toISOString()
    });
  }

  task.updatedAt = new Date().toISOString();
  merchant.status = computeMerchantStatus(merchant);
  merchant.updatedAt = new Date().toISOString();

  writeDb(db);

  return res.json({
    merchant: buildMerchantView(merchant),
    task
  });
});

app.post("/api/alerts/stuck", (req, res) => {
  const { merchantId, taskId, attemptCount, routeHistory, timestamp } = req.body;

  if (!merchantId || !taskId || !timestamp) {
    return res.status(400).json({ error: "merchantId, taskId, and timestamp are required." });
  }

  const db = readDb();
  const merchant = findMerchant(db, merchantId);

  if (!merchant) {
    return res.status(404).json({ error: "Merchant not found." });
  }

  const task = merchant.tasks.find((entry) => entry.id === taskId);

  if (!task) {
    return res.status(404).json({ error: "Task not found." });
  }

  task.status = "FAILED";
  task.updatedAt = new Date().toISOString();
  task.attemptCount = Math.max(task.attemptCount, Number(attemptCount || 0));
  merchant.status = "BLOCKED";
  merchant.updatedAt = new Date().toISOString();

  db.alerts.unshift({
    id: `alert-${Date.now()}`,
    merchantId,
    merchantName: merchant.name,
    taskId,
    taskTitle: task.title,
    attemptCount: Number(attemptCount || task.attemptCount || 0),
    routeHistory: Array.isArray(routeHistory) ? routeHistory : task.routeHistory,
    timestamp,
    status: "OPEN"
  });

  writeDb(db);

  return res.status(201).json({
    message: "Stuck alert recorded.",
    merchant: buildMerchantView(merchant)
  });
});

app.get("/api/admin/visibility", (req, res) => {
  const db = readDb();
  const merchants = db.merchants.map((merchant) => {
    const staleTasks = merchant.tasks.filter((task) => {
      return task.status !== "COMPLETED" && minutesSince(task.updatedAt) >= STALE_TASK_MINUTES;
    });

    return {
      id: merchant.id,
      name: merchant.name,
      status: merchant.status,
      percentComplete: buildMerchantView(merchant).percentComplete,
      updatedAt: merchant.updatedAt,
      staleTasks: staleTasks.map((task) => ({
        id: task.id,
        title: task.title,
        status: task.status,
        updatedAt: task.updatedAt,
        attemptCount: task.attemptCount
      })),
      blocked: merchant.status === "BLOCKED"
    };
  });

  return res.json({
    generatedAt: new Date().toISOString(),
    staleTaskThresholdMinutes: STALE_TASK_MINUTES,
    openAlerts: db.alerts,
    merchants
  });
});

if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`Merchant activation prototype running at http://${HOST}:${PORT}`);
  });
}

module.exports = app;
