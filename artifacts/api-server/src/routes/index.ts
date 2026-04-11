import { Router, type IRouter } from "express";
import healthRouter from "./health";
import emailChangeRouter from "./email-change";
import photosRouter from "./photos";

const router: IRouter = Router();

router.use(healthRouter);
router.use(emailChangeRouter);
router.use(photosRouter);

export default router;
