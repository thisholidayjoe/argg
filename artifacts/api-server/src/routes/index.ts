import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import emailChangeRouter from "./email-change";
import photosRouter from "./photos";
import verifyEmailRouter from "./verify-email";
import resetPasswordRouter from "./reset-password";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(emailChangeRouter);
router.use(photosRouter);
router.use(verifyEmailRouter);
router.use(resetPasswordRouter);

export default router;
