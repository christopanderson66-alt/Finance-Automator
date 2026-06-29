import { useState, useCallback } from "react";
import {
  useListAccounts,
  getListAccountsQueryKey,
  useCreateLinkToken,
  useExchangePublicToken,
  useDeleteAccount,
  useSyncAccount,
} from "@workspace/api-client-react";
import { usePlaidLink } from "react-plaid-link";
import { useQueryClient } from "@tanstack/react-query";
import { getGetDashboardSummaryQueryKey, getGetRecentTransactionsQueryKey } from "@workspace/api-client-react";
import { Building2, RefreshCw, Trash2, Plus, CreditCard, Landmark, PiggyBank, TrendingUp } from "lucide-react";

function formatCurrency(n: number | null | undefined) {
  if (n == null) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}

function formatDate(s: string | null | undefined) {
  if (!s) return "Never";
  return new Date(s).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function accountIcon(type: string) {
  switch (type.toLowerCase()) {
    case "credit": return <CreditCard className="w-5 h-5" />;
    case "investment": return <TrendingUp className="w-5 h-5" />;
    case "loan": return <Building2 className="w-5 h-5" />;
    case "depository":
    default: return <Landmark className="w-5 h-5" />;
  }
}

function PlaidLinkButton({ onSuccess }: { onSuccess: (publicToken: string, institutionId: string, institutionName: string) => void }) {
  const queryClient = useQueryClient();
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const createLinkToken = useCreateLinkToken();

  const { open, ready } = usePlaidLink({
    token: linkToken ?? "",
    onSuccess: (publicToken, metadata) => {
      onSuccess(publicToken, metadata.institution?.institution_id ?? "", metadata.institution?.name ?? "");
      setLinkToken(null);
    },
    onExit: () => setLinkToken(null),
  });

  const handleClick = async () => {
    if (linkToken) {
      open();
      return;
    }
    setIsCreating(true);
    createLinkToken.mutate(undefined, {
      onSuccess: (data) => {
        setLinkToken(data.linkToken);
        setIsCreating(false);
      },
      onError: () => setIsCreating(false),
    });
  };

  // Auto-open when token is ready
  if (linkToken && ready) {
    open();
  }

  return (
    <button
      onClick={handleClick}
      disabled={isCreating}
      className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
    >
      <Plus className="w-4 h-4" />
      {isCreating ? "Loading..." : "Connect Account"}
    </button>
  );
}

export default function Accounts() {
  const queryClient = useQueryClient();
  const { data: accounts, isLoading } = useListAccounts();
  const deleteAccount = useDeleteAccount();
  const syncAccount = useSyncAccount();
  const exchangeToken = useExchangePublicToken();
  const [syncingId, setSyncingId] = useState<number | null>(null);

  const handleLinkSuccess = useCallback((publicToken: string, institutionId: string, institutionName: string) => {
    exchangeToken.mutate(
      { data: { publicToken, institutionId, institutionName } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAccountsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        },
      }
    );
  }, [exchangeToken, queryClient]);

  const handleSync = (id: number) => {
    setSyncingId(id);
    syncAccount.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAccountsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetRecentTransactionsQueryKey() });
          setSyncingId(null);
        },
        onError: () => setSyncingId(null),
      }
    );
  };

  const handleDelete = (id: number) => {
    if (!confirm("Disconnect this account? All associated transactions will be removed.")) return;
    deleteAccount.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAccountsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        },
      }
    );
  };

  const totalBalance = accounts?.reduce((s, a) => s + (a.currentBalance ?? 0), 0) ?? 0;

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Connected Accounts</h1>
          <p className="text-muted-foreground text-sm mt-1">{accounts?.length ?? 0} account{accounts?.length !== 1 ? "s" : ""} connected</p>
        </div>
        <PlaidLinkButton onSuccess={handleLinkSuccess} />
      </div>

      {/* Total Balance */}
      {(accounts?.length ?? 0) > 0 && (
        <div className="bg-card border border-border rounded-xl p-6">
          <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Total Balance Across All Accounts</p>
          <p className="text-3xl font-bold mt-2">{formatCurrency(totalBalance)}</p>
        </div>
      )}

      {/* Account List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="bg-card border border-border rounded-xl p-6 animate-pulse">
              <div className="h-4 w-48 bg-muted rounded mb-3" />
              <div className="h-3 w-32 bg-muted rounded" />
            </div>
          ))}
        </div>
      ) : !accounts || accounts.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 flex flex-col items-center gap-4 text-center">
          <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
            <PiggyBank className="w-6 h-6 text-muted-foreground" />
          </div>
          <div>
            <p className="font-medium">No accounts connected</p>
            <p className="text-sm text-muted-foreground mt-1">Connect your bank to start tracking finances automatically.</p>
          </div>
          <PlaidLinkButton onSuccess={handleLinkSuccess} />
        </div>
      ) : (
        <div className="space-y-3">
          {accounts.map((account) => (
            <div key={account.id} className="bg-card border border-border rounded-xl p-6 flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground flex-shrink-0">
                {accountIcon(account.accountType)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium truncate">{account.accountName}</p>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground capitalize hidden sm:block">{account.accountType}</span>
                </div>
                <p className="text-sm text-muted-foreground">{account.institutionName}{account.mask ? ` ···${account.mask}` : ""}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Synced {formatDate(account.lastSynced)}</p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="font-bold text-lg">{formatCurrency(account.currentBalance)}</p>
                {account.availableBalance != null && account.availableBalance !== account.currentBalance && (
                  <p className="text-xs text-muted-foreground">{formatCurrency(account.availableBalance)} available</p>
                )}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => handleSync(account.id)}
                  disabled={syncingId === account.id}
                  title="Sync transactions"
                  className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${syncingId === account.id ? "animate-spin" : ""}`} />
                </button>
                <button
                  onClick={() => handleDelete(account.id)}
                  title="Disconnect account"
                  className="p-2 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Info note */}
      <p className="text-xs text-muted-foreground text-center">
        Plaid connects read-only to your bank. We never store your login credentials and cannot move money.
      </p>
    </div>
  );
}
