import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import emailChangeRouter from "./email-change.js";
import photosRouter from "./photos.js";
import verifyEmailRouter from "./verify-email.js";
import resetPasswordRouter from "./reset-password.js";
import entriesRouter from "./entries.js";
import quotesRouter from "./quotes.js";
import aiRouter from "./ai.js";
import rewardsRouter from "./rewards.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(emailChangeRouter);
router.use(photosRouter);
router.use(verifyEmailRouter);
router.use(resetPasswordRouter);
router.use(entriesRouter);
router.use(quotesRouter);
router.use(aiRouter);
router.use(rewardsRouter);

export default router;
