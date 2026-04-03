import { Router, type IRouter } from "express";
import healthRouter from "./health";
import siteRouter from "./site";
import auditRouter from "./audit";
import keywordsRouter from "./keywords";
import contentRouter from "./content";
import pagesRouter from "./pages";

const router: IRouter = Router();

router.use(healthRouter);
router.use(siteRouter);
router.use(auditRouter);
router.use(keywordsRouter);
router.use(contentRouter);
router.use(pagesRouter);

export default router;
