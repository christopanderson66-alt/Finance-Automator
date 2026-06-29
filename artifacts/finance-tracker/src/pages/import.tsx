import { useState, useRef, useCallback } from "react";
import { useListAccounts, getListTransactionsQueryKey, getGetRecentTransactionsQueryKey, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Upload, Camera, FileSpreadsheet, CheckCircle, XCircle, Loader2, X, ChevronRight } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Step = "pick" | "csv-upload" | "csv-result" | "receipt-upload" | "receipt-review" | "done";

interface ExtractedTx {
  merchantName: string;
  amount: number;
  date: string;
  note: string | null;
  categoryId?: number | null;
  include: boolean;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Math.abs(n));
}

export default function Import() {
  const queryClient = useQueryClient();
  const { data: accounts } = useListAccounts();
  const [step, setStep] = useState<Step>("pick");
  const [accountId, setAccountId] = useState<number | "">(accounts?.[0]?.id ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [csvResult, setCsvResult] = useState<{ imported: number; skipped: number; total: number } | null>(null);
  const [extractedTxs, setExtractedTxs] = useState<ExtractedTx[]>([]);
  const [doneCount, setDoneCount] = useState(0);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const receiptInputRef = useRef<HTMLInputElement>(null);

  const invalidateAll = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: getListTransactionsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetRecentTransactionsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  }, [queryClient]);

  // --- CSV Upload ---
  const handleCsvFile = async (file: File) => {
    if (!accountId) { setError("Select an account first"); return; }
    setLoading(true);
    setError(null);
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch(`${BASE}/api/import/csv`, { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Import failed"); setLoading(false); return; }
      setCsvResult(data);
      setStep("csv-result");
      invalidateAll();
    } catch (e) {
      setError("Network error — please try again");
    }
    setLoading(false);
  };

  // --- Receipt Upload ---
  const handleReceiptFile = async (file: File) => {
    setLoading(true);
    setError(null);
    const form = new FormData();
    form.append("image", file);
    try {
      const res = await fetch(`${BASE}/api/import/receipt`, { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Could not read image"); setLoading(false); return; }
      if (!data.transactions?.length) { setError("No transactions found in this image. Try a clearer photo."); setLoading(false); return; }
      setExtractedTxs(data.transactions.map((t: ExtractedTx) => ({ ...t, include: true })));
      setStep("receipt-review");
    } catch (e) {
      setError("Network error — please try again");
    }
    setLoading(false);
  };

  // --- Confirm receipt ---
  const handleConfirmReceipt = async () => {
    if (!accountId) { setError("Select an account first"); return; }
    setLoading(true);
    const toSave = extractedTxs.filter((t) => t.include);
    try {
      const res = await fetch(`${BASE}/api/import/receipt/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transactions: toSave, accountId }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Save failed"); setLoading(false); return; }
      setDoneCount(data.imported);
      setStep("done");
      invalidateAll();
    } catch (e) {
      setError("Network error — please try again");
    }
    setLoading(false);
  };

  const reset = () => {
    setStep("pick");
    setError(null);
    setCsvResult(null);
    setExtractedTxs([]);
    setDoneCount(0);
    setLoading(false);
  };

  return (
    <div className="p-8 space-y-8 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Import Transactions</h1>
        <p className="text-muted-foreground text-sm mt-1">Add transactions from Amazon, receipts, or bank statements</p>
      </div>

      {/* Account selector — always visible */}
      {step !== "done" && (
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <label className="text-sm font-medium">Save transactions to account</label>
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value ? parseInt(e.target.value) : "")}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">Select account...</option>
            {accounts?.map((a) => (
              <option key={a.id} value={a.id}>{a.institutionName} — {a.accountName}</option>
            ))}
          </select>
          {!accounts?.length && (
            <p className="text-xs text-amber-500">Connect a bank account first (Accounts page) before importing.</p>
          )}
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-4 flex items-start gap-3">
          <XCircle className="w-4 h-4 text-destructive mt-0.5 flex-shrink-0" />
          <p className="text-sm text-destructive">{error}</p>
          <button onClick={() => setError(null)} className="ml-auto flex-shrink-0"><X className="w-4 h-4 text-destructive/60" /></button>
        </div>
      )}

      {/* Step: Pick method */}
      {step === "pick" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            onClick={() => setStep("csv-upload")}
            className="bg-card border border-border rounded-xl p-6 text-left hover:border-primary/50 hover:bg-card/80 transition-all group"
          >
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center mb-4 group-hover:bg-amber-500/20 transition-colors">
              <FileSpreadsheet className="w-5 h-5 text-amber-500" />
            </div>
            <h3 className="font-semibold mb-1">Amazon Order History</h3>
            <p className="text-sm text-muted-foreground">Upload the CSV from Amazon's Order History Reports page</p>
            <div className="flex items-center gap-1 mt-4 text-xs text-primary">
              <span>Upload CSV</span><ChevronRight className="w-3 h-3" />
            </div>
          </button>

          <button
            onClick={() => setStep("receipt-upload")}
            className="bg-card border border-border rounded-xl p-6 text-left hover:border-primary/50 hover:bg-card/80 transition-all group"
          >
            <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center mb-4 group-hover:bg-green-500/20 transition-colors">
              <Camera className="w-5 h-5 text-green-500" />
            </div>
            <h3 className="font-semibold mb-1">Scan Receipt or Statement</h3>
            <p className="text-sm text-muted-foreground">Take a photo or upload an image — AI reads the transactions automatically</p>
            <div className="flex items-center gap-1 mt-4 text-xs text-primary">
              <span>Scan image</span><ChevronRight className="w-3 h-3" />
            </div>
          </button>
        </div>
      )}

      {/* Step: CSV Upload */}
      {step === "csv-upload" && (
        <div className="space-y-4">
          <div className="bg-muted/30 border border-border rounded-xl p-5 space-y-3 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">How to get your Amazon CSV:</p>
            <ol className="list-decimal list-inside space-y-1.5">
              <li>Go to <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">amazon.com → Account → Order History Reports</span></li>
              <li>Select "Items" report type and your date range</li>
              <li>Click Request Report — Amazon emails you the file</li>
              <li>Upload that CSV here</li>
            </ol>
          </div>

          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleCsvFile(f); }}
          />
          <button
            onClick={() => csvInputRef.current?.click()}
            disabled={loading || !accountId}
            className="w-full border-2 border-dashed border-border rounded-xl p-10 flex flex-col items-center gap-3 hover:border-primary/50 hover:bg-muted/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? (
              <Loader2 className="w-8 h-8 text-muted-foreground animate-spin" />
            ) : (
              <Upload className="w-8 h-8 text-muted-foreground" />
            )}
            <span className="text-sm font-medium">{loading ? "Importing..." : "Click to choose CSV file"}</span>
            <span className="text-xs text-muted-foreground">or drag & drop</span>
          </button>
          <button onClick={reset} className="text-sm text-muted-foreground hover:text-foreground transition-colors">← Back</button>
        </div>
      )}

      {/* Step: CSV Result */}
      {step === "csv-result" && csvResult && (
        <div className="space-y-6">
          <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-6 flex items-center gap-4">
            <CheckCircle className="w-8 h-8 text-green-500 flex-shrink-0" />
            <div>
              <p className="font-semibold text-green-500">Import complete</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                {csvResult.imported} transaction{csvResult.imported !== 1 ? "s" : ""} imported
                {csvResult.skipped > 0 ? `, ${csvResult.skipped} skipped (already existed)` : ""}
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={reset} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-muted transition-colors">Import More</button>
            <a href="/" className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity text-center">View Transactions</a>
          </div>
        </div>
      )}

      {/* Step: Receipt Upload */}
      {step === "receipt-upload" && (
        <div className="space-y-4">
          <div className="bg-muted/30 border border-border rounded-xl p-4 text-sm text-muted-foreground">
            Works with receipts, bank statements, invoices, or any image with transaction data. The AI will extract merchant names, amounts, and dates automatically.
          </div>
          <input
            ref={receiptInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleReceiptFile(f); }}
          />
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                if (receiptInputRef.current) {
                  receiptInputRef.current.removeAttribute("capture");
                  receiptInputRef.current.click();
                  receiptInputRef.current.setAttribute("capture", "environment");
                }
              }}
              disabled={loading}
              className="border border-border rounded-xl p-6 flex flex-col items-center gap-3 hover:border-primary/50 hover:bg-muted/20 transition-all disabled:opacity-40"
            >
              <Upload className="w-6 h-6 text-muted-foreground" />
              <span className="text-sm font-medium">Upload Image</span>
              <span className="text-xs text-muted-foreground">JPG, PNG, PDF</span>
            </button>
            <button
              onClick={() => receiptInputRef.current?.click()}
              disabled={loading}
              className="border border-border rounded-xl p-6 flex flex-col items-center gap-3 hover:border-primary/50 hover:bg-muted/20 transition-all disabled:opacity-40"
            >
              {loading ? <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" /> : <Camera className="w-6 h-6 text-muted-foreground" />}
              <span className="text-sm font-medium">{loading ? "Scanning..." : "Take Photo"}</span>
              <span className="text-xs text-muted-foreground">Use camera</span>
            </button>
          </div>
          <button onClick={reset} className="text-sm text-muted-foreground hover:text-foreground transition-colors">← Back</button>
        </div>
      )}

      {/* Step: Receipt Review */}
      {step === "receipt-review" && (
        <div className="space-y-5">
          <div>
            <h2 className="font-semibold">Review extracted transactions</h2>
            <p className="text-sm text-muted-foreground mt-1">Uncheck anything you don't want to save.</p>
          </div>
          <div className="space-y-2">
            {extractedTxs.map((tx, i) => (
              <div key={i} className={`bg-card border rounded-xl p-4 flex items-center gap-4 transition-colors ${tx.include ? "border-border" : "border-border/40 opacity-50"}`}>
                <input
                  type="checkbox"
                  checked={tx.include}
                  onChange={(e) => setExtractedTxs((prev) => prev.map((t, j) => j === i ? { ...t, include: e.target.checked } : t))}
                  className="w-4 h-4 flex-shrink-0 accent-green-500"
                />
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={tx.merchantName}
                    onChange={(e) => setExtractedTxs((prev) => prev.map((t, j) => j === i ? { ...t, merchantName: e.target.value } : t))}
                    className="w-full bg-transparent text-sm font-medium focus:outline-none border-b border-transparent focus:border-border"
                  />
                  <div className="flex items-center gap-2 mt-0.5">
                    <input
                      type="date"
                      value={tx.date}
                      onChange={(e) => setExtractedTxs((prev) => prev.map((t, j) => j === i ? { ...t, date: e.target.value } : t))}
                      className="bg-transparent text-xs text-muted-foreground focus:outline-none"
                    />
                    {tx.note && <span className="text-xs text-muted-foreground truncate">· {tx.note}</span>}
                  </div>
                </div>
                <div className="flex-shrink-0">
                  <input
                    type="number"
                    value={tx.amount}
                    step="0.01"
                    onChange={(e) => setExtractedTxs((prev) => prev.map((t, j) => j === i ? { ...t, amount: parseFloat(e.target.value) } : t))}
                    className={`w-24 bg-transparent text-sm font-semibold text-right focus:outline-none tabular-nums ${tx.amount < 0 ? "text-green-500" : "text-foreground"}`}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            <button onClick={() => setStep("receipt-upload")} className="px-4 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-muted transition-colors">← Rescan</button>
            <button
              onClick={handleConfirmReceipt}
              disabled={loading || !accountId || !extractedTxs.some((t) => t.include)}
              className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Save {extractedTxs.filter((t) => t.include).length} transaction{extractedTxs.filter((t) => t.include).length !== 1 ? "s" : ""}
            </button>
          </div>
        </div>
      )}

      {/* Step: Done */}
      {step === "done" && (
        <div className="space-y-6">
          <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-6 flex items-center gap-4">
            <CheckCircle className="w-8 h-8 text-green-500 flex-shrink-0" />
            <div>
              <p className="font-semibold text-green-500">Saved successfully</p>
              <p className="text-sm text-muted-foreground mt-0.5">{doneCount} transaction{doneCount !== 1 ? "s" : ""} added to your account</p>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={reset} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-muted transition-colors">Import More</button>
            <a href="/transactions" className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity text-center">View Transactions</a>
          </div>
        </div>
      )}
    </div>
  );
}
