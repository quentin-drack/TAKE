import { createInterface } from "node:readline/promises";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { parseArgs } from "node:util";
import { join } from "node:path";
import { z } from "zod";
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    model: { type: "string", default: "qwen3:0.6b" },
    base: { type: "string", default: "http://127.0.0.1:11434/v1" },
    open: { type: "boolean" },
    json: { type: "boolean" },
    demo: { type: "boolean" },
    review: { type: "boolean" },
    config: { type: "boolean" },
    help: { type: "boolean" },
  },
});
async function start() {
  if (values.demo) {
    const { homedir } = await import("node:os");
    process.env.TAKE_HOME =
      process.env.TAKE_DEMO_HOME ||
      join(homedir(), "Documents", "TAKE Studio 0.5 - Demo");
    process.env.TAKE_PORT = process.env.TAKE_DEMO_PORT || "47835";
    process.env.TAKE_DEMO = "1";
    values.open = true;
  }
  if (values.config) {
    console.log(
      JSON.stringify(
        {
          mcpServers: {
            "take-studio": {
              command: process.execPath,
              args: [join(__dirname, "server.cjs")],
            },
          },
        },
        null,
        2,
      ),
    );
    return;
  }
  if (values.help || (!positionals.length && !values.open)) {
    console.log(
      'node mcp/local.cjs [--demo | --config | --review] [--base http://127.0.0.1:1234/v1] [--model ID] [--json] [--open] "Describe your shot"',
    );
    return;
  }
  const plan = positionals.length ? await generate() : null;
  async function generate() {
    const url = new URL(values.base.replace(/\/$/, "") + "/chat/completions");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      !["http:", "https:"].includes(url.protocol)
    )
      throw Error("Only local addresses are supported.");
    const spec = z.strictObject({
      title: z.string().min(1).max(72),
      subject: z.enum(["car", "person", "bottle", "tree", "ball"]),
      color: z.enum([
        "red",
        "black",
        "white",
        "green",
        "orange",
        "yellow",
        "blue",
        "purple",
      ]),
      environment: z.enum(["studio", "canyon", "alps", "tokyo"]),
      camera: z.enum(["orbit", "side", "dolly", "crane", "wide", "low"]),
      seconds: z.int().min(2).max(12),
    });
    const schema = z.toJSONSchema(spec, { target: "draft-7" });
    const answer = await fetch(url, {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(120000),
      body: JSON.stringify({
        model: values.model,
        temperature: 0.18,
        max_tokens: 650,
        stream: false,
        messages: [
          {
            role: "system",
            content:
              "Turn the brief into one 3D shot. Output JSON only following this schema. Write a short title in English. Default 5 seconds. " +
              JSON.stringify(schema),
          },
          { role: "user", content: positionals.join(" ") + " /no_think" },
        ],
        response_format: values.json
          ? { type: "json_object" }
          : {
              type: "json_schema",
              json_schema: { name: "shot", strict: true, schema },
            },
      }),
    });
    if (!answer.ok)
      throw Error(
        "Local model HTTP " +
          answer.status +
          " " +
          (await answer.text()).slice(0, 240),
      );
    const msg = (await answer.json()).choices[0].message.content;
    const plan = spec.parse(
      JSON.parse(msg.replace(/<think>[\s\S]*?<\/think>/g, "").trim()),
    );
    // Keep unambiguous shot details even when a small model misses one.
    const brief = positionals.join(" ").toLowerCase();
    const lexicon = {
      subject: {
        car: "car|automobile",
        person: "person|astronaut|character",
        bottle: "bottle|flask",
        tree: "tree",
        ball: "ball|sphere",
      },
      environment: {
        tokyo: "tokyo",
        alps: "alps|mountains?",
        canyon: "canyon|desert",
        studio: "studio",
      },
      camera: {
        side: "side|lateral",
        crane: "crane",
        low: "low angle",
        wide: "wide shot",
        dolly: "dolly|push in",
        orbit: "orbit|orbital|circle around",
      },
      color: {
        yellow: "yellow",
        blue: "blue",
        white: "white",
        black: "black",
        red: "red",
        green: "green",
        purple: "purple|violet",
        orange: "orange",
      },
    };
    if (!/\b(no|not|without|except|neither|nor)\b/.test(brief)) {
      for (const [field, choices] of Object.entries(lexicon)) {
        const keys = Object.keys(choices).filter((k) =>
          new RegExp("\\b(?:" + choices[k] + ")\\b").test(brief),
        );
        if (keys.length === 1) plan[field] = keys[0];
      }
      const duration = brief.match(/\b([2-9]|1[0-2])\s*s(?:ec(?:ond)?s?)?\b/);
      if (duration) plan.seconds = Number(duration[1]);
    }
    console.log("Model", values.model, plan);
    if (values.review) {
      const rl = createInterface({
        input: process.stdin,
        output: process.stdout,
      });
      try {
        while (true) {
          const answer = (
            await rl.question("Create [y] · Edit [c] · Cancel [Enter] > ")
          )
            .trim()
            .toLowerCase();
          if (answer === "y") break;
          if (answer !== "c") {
            console.log("Creation canceled");
            process.exit(0);
          }
          for (const key of Object.keys(plan)) {
            const options = spec.shape[key].options;
            const val = (
              await rl.question(
                key +
                  " [" +
                  plan[key] +
                  "] " +
                  (options?.join("/") || "") +
                  " > ",
              )
            ).trim();
            if (!val) continue;
            const next = spec.shape[key].safeParse(
              key === "seconds" ? Number(val) : val,
            );
            if (next.success) plan[key] = next.data;
            else console.log("Invalid value. Previous value kept.");
          }
          console.log(plan);
        }
      } finally {
        rl.close();
      }
    }
    return plan;
  }
  const client = new Client({ name: "take-local", version: "0.5.3" });
  const call = async (name, args = {}) => {
    const res = await client.callTool({ name, arguments: args });
    if (res.isError) throw Error(res.content[0].text);
    return JSON.parse(res.content[0].text);
  };
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [join(__dirname, "server.cjs")],
        env: Object.fromEntries(
          Object.entries(process.env).filter(
            ([k, v]) =>
              v &&
              /^(HOME|USERPROFILE|PATH|TMPDIR|TEMP|TMP|SystemRoot|TAKE_HOME|TAKE_DEMO|TAKE_PORT|TAKE_NO_OPEN)$/i.test(
                k,
              ),
          ),
        ),
      }),
    );
    const state = await call("take_list");
    if (!plan) {
      await call("take_open");
      console.log("Studio", state.studio);
      return;
    }
    if (state.paused) throw Error("AI control paused in TAKE.");
    const colors = {
      red: "#ed2e28",
      white: "#fcf4e3",
      black: "#222130",
      orange: "#ff7314",
      yellow: "#ffce17",
      green: "#26bc81",
      blue: "#2195f9",
      purple: "#8f5af2",
    };
    const { shot, revision } = await call("take_create", {
      name: plan.title,
      template: "empty",
    });
    const actions = [
      {
        op: "settings",
        duration: plan.seconds,
        environment: plan.environment,
        sky: plan.environment === "tokyo" ? "#222147" : "#cfe4ff",
      },
      {
        op: "add",
        id: "subject",
        kind: plan.subject,
        color: colors[plan.color],
        clip: -1,
      },
      {
        op: "camera",
        preset: plan.camera,
        target: "subject",
        fov: plan.subject === "bottle" ? 26 : 40,
      },
    ];
    await call("take_edit", { shot, revision, actions });
    const saved = await call("take_export", { shot, format: "project" });
    console.log("Project", saved.path);
    if (values.open) await call("take_open", { shot });
  } finally {
    await client.close();
  }
}
start().catch((e) => {
  console.error(e.cause?.message || e.message);
  process.exitCode = 1;
});
