"use client";

import { useState } from "react";
export default function SandboxPage() {
  const sampleStudents = [{ id: 1, name: "Aarav", course: "BCA" }, { id: 2, name: "Meera", course: "BCA" }];
  const [tab, setTab] = useState<"sql" | "shell" | "web">("sql");
  const [sql, setSql] = useState("SELECT * FROM Students;");
  const [sqlOutput, setSqlOutput] = useState<Record<string, unknown>[]>(sampleStudents);
  const [shellInput, setShellInput] = useState("");
  const [shellHistory, setShellHistory] = useState<string[]>(["ExamOS Linux Simulator", "Type help to begin"]);
  const [cwd, setCwd] = useState("/home/student");
  const [files, setFiles] = useState<Record<string, string>>({ "/home/student/readme.txt": "Linux practice", "/etc/os-release": "ExamOS Linux" });
  const [html, setHtml] = useState('<main style="padding:24px;font-family:sans-serif"><h1>Web Practice</h1><button onclick="alert(\'Hello!\')">Click me</button></main>');
  const [css, setCss] = useState("body { background: #09090b; color: white; }");
  const [js, setJs] = useState("");


  function runSql() {
    const normalized = sql.trim().toLowerCase();
    if (normalized.includes("select") && normalized.includes("students")) {
      if (normalized.includes("where")) setSqlOutput(sampleStudents.filter((row) => row.course === "BCA"));
      else setSqlOutput(sampleStudents);
      return;
    }
    if (normalized.includes("create table") || normalized.includes("insert into")) setSqlOutput([{ result: "Command executed successfully" }]);
    else setSqlOutput([{ error: "Supported: CREATE TABLE, INSERT, SELECT * FROM Students, WHERE, and JOIN basics" }]);
  }

  function runShell(commandLine: string) {
    const [command, ...args] = commandLine.trim().split(/\s+/);
    if (!command) return;
    let response = "";
    if (command === "clear") { setShellHistory([]); return; }
    if (command === "help") response = "ls pwd cd mkdir touch cat grep chmod ps echo clear";
    else if (command === "pwd") response = cwd;
    else if (command === "ls") response = Object.keys(files).filter((path) => path.startsWith(cwd + "/") && path.slice(cwd.length + 1).indexOf("/") < 0).map((path) => path.split("/").pop()).join("  ") || "Directory empty";
    else if (command === "cd") setCwd(args[0] === "/" ? "/" : args[0]?.startsWith("/") ? args[0] : `${cwd}/${args[0]}`.replace("/.", ""));
    else if (command === "mkdir") setFiles((current) => ({ ...current, [`${cwd}/${args[0]}/.keep`]: "" }));
    else if (command === "touch") setFiles((current) => ({ ...current, [`${cwd}/${args[0] ?? "untitled"}`]: "" }));
    else if (command === "cat") response = files[args[0]?.startsWith("/") ? args[0] : `${cwd}/${args[0]}`] ?? "cat: file not found";
    else if (command === "echo") response = args.join(" ");
    else if (command === "ps") response = "PID COMMAND\n101 bash\n204 node";
    else if (command === "grep") response = Object.entries(files).filter(([, content]) => content.includes(args[0] ?? "")).map(([path]) => path).join("\n") || "No matches";
    else if (command === "chmod") response = "Mode updated";
    else response = `bash: ${command}: command not found`;
    setShellHistory((rows) => [...rows, `${cwd}$ ${commandLine}`, ...(response ? [response] : [])]);
  }

  const preview = "<!doctype html><html><head><style>" + css + "</style></head><body>" + html + "<script>" + js + "<" + "/script></body></html>";

  return (
    <main className="mx-auto w-full max-w-[1440px] min-w-0 px-4 py-6">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-violet-400">Practical Laboratory</p><h1 className="mt-1 text-2xl font-semibold">Interactive Sandbox</h1>
      <div className="mt-4 flex gap-2">{(["sql","shell","web"] as const).map((item) => <button key={item} onClick={() => setTab(item)} className={`rounded-xl px-3 py-2 text-sm ${tab === item ? "bg-violet-600" : "border border-white/10"}`}>{item === "sql" ? "SQL Playground" : item === "shell" ? "Linux Shell" : "HTML/CSS/JS"}</button>)}</div>
      {tab === "sql" && <section className="mt-4 grid min-w-0 gap-4 lg:grid-cols-2"><textarea value={sql} onChange={(event) => setSql(event.target.value)} className="min-h-72 rounded-2xl border border-white/10 bg-zinc-950 p-4 font-mono text-sm" /><div className="glass min-w-0 overflow-auto rounded-2xl p-4"><button onClick={runSql} className="mb-3 rounded-xl bg-violet-600 px-3 py-2 text-sm">Run Query</button>{sqlOutput.length > 0 && <table className="w-full text-sm"><thead><tr>{Object.keys(sqlOutput[0]).map((key) => <th key={key} className="border-b border-white/10 px-2 py-2 text-left text-violet-300">{key}</th>)}</tr></thead><tbody>{sqlOutput.map((row, index) => <tr key={index}>{Object.values(row).map((value, i) => <td key={i} className="border-b border-white/[.05] px-2 py-2">{String(value)}</td>)}</tr>)}</tbody></table>}</div></section>}
      {tab === "shell" && <section className="glass mt-4 min-h-[440px] rounded-2xl bg-black p-4 font-mono text-sm"><div className="h-72 overflow-y-auto">{shellHistory.map((line, index) => <p key={index} className={line === "ExamOS Linux Simulator" ? "text-violet-300" : "whitespace-pre-wrap text-zinc-300"}>{line}</p>)}</div><form onSubmit={(event) => { event.preventDefault(); runShell(shellInput); setShellInput(""); }}><span className="text-emerald-400">{cwd}$ </span><input value={shellInput} onChange={(event) => setShellInput(event.target.value)} className="w-[calc(100%-160px)] bg-transparent outline-none" /></form></section>}
      {tab === "web" && <section className="mt-4 grid min-w-0 gap-4 lg:grid-cols-2"><div className="grid gap-2"><textarea value={html} onChange={(event) => setHtml(event.target.value)} placeholder="HTML" className="min-h-28 rounded-xl border border-white/10 bg-zinc-950 p-3 font-mono text-sm" /><textarea value={css} onChange={(event) => setCss(event.target.value)} placeholder="CSS" className="min-h-28 rounded-xl border border-white/10 bg-zinc-950 p-3 font-mono text-sm" /><textarea value={js} onChange={(event) => setJs(event.target.value)} placeholder="JavaScript" className="min-h-28 rounded-xl border border-white/10 bg-zinc-950 p-3 font-mono text-sm" /></div><iframe title="Live web preview" sandbox="allow-scripts" srcDoc={preview} className="min-h-[380px] w-full rounded-2xl border border-white/10 bg-white" /></section>}
    </main>
  );
}
