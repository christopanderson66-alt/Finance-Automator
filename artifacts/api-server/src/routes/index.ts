import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import plaidRouter from "./plaid";
import accountsRouter from "./accounts";
import transactionsRouter from "./transactions";
import categoriesRouter from "./categories";
import budgetsRouter from "./budgets";
import dashboardRouter from "./dashboard";
import reportsRouter from "./reports";
import importRouter from "./import";
import routinesRouter from "./routines";
import subscriptionsRouter from "./subscriptions";
import integrationsRouter from "./integrations";
import entitiesRouter from "./entities";
import loansRouter from "./loans";
import taggingRulesRouter from "./tagging-rules";
import netWorthRouter from "./net-worth";
import retirementRouter from "./retirement";
import savingsGoalsRouter from "./savings-goals";
import mileageRouter from "./mileage";
import plReportRouter from "./pl-report";
import usersRouter from "./users";
import budgetIntelligenceRouter from "./budget-intelligence";
import taxesRouter from "./taxes";
import assetsRouter from "./assets";
import retirementAccountsRouter from "./retirement-accounts";
import scorecardRouter from "./scorecard";
import emergencyFundRouter from "./emergency-fund";
import insuranceRouter from "./insurance";
import documentsRouter from "./documents";
import onboardingRouter from "./onboarding";
import guidePdfRouter from "./guide-pdf";
import { requireAuth } from "../middleware/auth";

const router: IRouter = Router();

const PUBLIC_PREFIXES = ["/health", "/auth/", "/guide-pdf"];

function authGuard(req: Request, res: Response, next: NextFunction) {
  if (PUBLIC_PREFIXES.some((p) => req.path.startsWith(p))) return next();
  return requireAuth(req, res, next);
}

router.use(authGuard);

router.use(healthRouter);
router.use(authRouter);
router.use(plaidRouter);
router.use(accountsRouter);
router.use(transactionsRouter);
router.use(categoriesRouter);
router.use(budgetsRouter);
router.use(dashboardRouter);
router.use(reportsRouter);
router.use(importRouter);
router.use(routinesRouter);
router.use(subscriptionsRouter);
router.use(integrationsRouter);
router.use(entitiesRouter);
router.use(loansRouter);
router.use(taggingRulesRouter);
router.use(netWorthRouter);
router.use(retirementRouter);
router.use(savingsGoalsRouter);
router.use(mileageRouter);
router.use(plReportRouter);
router.use(usersRouter);
router.use(budgetIntelligenceRouter);
router.use(taxesRouter);
router.use(assetsRouter);
router.use(retirementAccountsRouter);
router.use(scorecardRouter);
router.use(emergencyFundRouter);
router.use(insuranceRouter);
router.use(documentsRouter);
router.use(onboardingRouter);
router.use("/guide-pdf", guidePdfRouter);

export default router;
