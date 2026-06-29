import { Router, type IRouter } from "express";
import healthRouter from "./health";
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

const router: IRouter = Router();

router.use(healthRouter);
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

export default router;
