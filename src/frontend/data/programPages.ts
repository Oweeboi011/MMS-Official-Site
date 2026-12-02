// Every program page (own route + layout); App, the search index and the site map read this list.
import { bmcPage, openClimbsPage, outreachPage, sartPage, type ProgramPageData } from './pages.ts';
import { trainingPages } from './trainingPages.ts';

export const programPages: ProgramPageData[] = [bmcPage, ...trainingPages, openClimbsPage, outreachPage, sartPage];
