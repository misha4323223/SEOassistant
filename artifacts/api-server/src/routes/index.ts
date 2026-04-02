import { Router, type IRouter } from "express";
import healthRouter from "./health";
import siteRouter from "./site";
import auditRouter from "./audit";
import keywordsRouter from "./keywords";
import contentRouter from "./content";

const router: IRouter = Router();

router.use(healthRouter);
router.use(siteRouter);
router.use(auditRouter);
router.use(keywordsRouter);
router.use(contentRouter);

export default router;
