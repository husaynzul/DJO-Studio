import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import dashboardRouter from "./dashboard";
import analyticsRouter from "./analytics";
import contentRouter from "./content";
import aiRouter from "./ai";
import researchRouter from "./research";
import subscriptionRouter from "./subscription";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(dashboardRouter);
router.use(analyticsRouter);
router.use(contentRouter);
router.use(aiRouter);
router.use(researchRouter);
router.use(subscriptionRouter);
router.use(adminRouter);

export default router;
