import { Router, type IRouter } from "express";
import healthRouter from "./health";
import emailChangeRouter from "./email-change";

const router: IRouter = Router();

router.use(healthRouter);
router.use(emailChangeRouter);

export default router;
