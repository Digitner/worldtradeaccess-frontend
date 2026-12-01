/* eslint-disable */
/* Markup built by the pages uses inline handlers (onclick="go('#/')"), so these helpers are exposed on window. */
import { ico, esc, bold, initialsOf, wc, load, save, img, photo, imgTag, fmtDate, fmtShort, isEmail } from '../utils/helpers.js';
import { reqField } from '../utils/forms.js';
import { go, curBase, softRefresh, route } from '../utils/router.js';
import { shared, myId, forms, allMembers, allFunding, myIntros, myDealStage, myDeals, record, publishListing, publishFunding } from '../utils/store.js';
import { effectiveDark, toggleTheme } from '../themes/theme.js';
import { toast } from '../components/Toasts/toast.js';
import { renderChrome, closeMenu } from '../components/Navbar/navbar.js';
import { subFooter } from '../components/Footer/subscribe.js';
import { carousel, mountCarousels } from '../components/Carousel/Carousel.js';
import { adClick, adLeaderHTML, adSideHTML, adInlineHTML } from '../components/Ads/Ads.js';
import { ccChip, pIco, typeTag } from '../components/Chips/Chips.js';
import { ringHTML } from '../components/ScoreRing/ScoreRing.js';
import { mktCardHTML } from '../components/MarketCard/MarketCard.js';
import { fundRailHTML } from '../components/FundingCard/FundingCard.js';
import { heroSearch, heroChip, rankTab, viewHome } from '../pages/Home/Home.js';
import { viewRegister } from '../pages/Register/Register.js';
import { viewLogin, logout } from '../pages/Login/Login.js';
import { viewDashboard, toggleIntro, introRespond, dealRespond, dealAdvance, dealWithdraw, fundEdit, fundToggle, fundDelete } from '../pages/Dashboard/Dashboard.js';
import { viewEditListing } from '../pages/EditListing/EditListing.js';
import { quickSearch, viewSearch, runSearch, localMatch, renderMatches } from '../pages/Search/Search.js';
import { viewDirectory, paintDir } from '../pages/Directory/Directory.js';
import { viewMember, openVideo, openGallery, closeVideo } from '../pages/Member/Member.js';
import { viewDeal } from '../pages/Deal/Deal.js';
import { viewFunding, paintFund, fundEditOwn, fundCloseOwn } from '../pages/Funding/Funding.js';
import { viewNews, toggleNews } from '../pages/News/News.js';
import { viewContact } from '../pages/Contact/Contact.js';
import { newsView, contentView, admUserView, contentSeed, admSubsRefresh, admContactRefresh, admContactReply, admUsersRefresh, admUsersRoleFilter, admFundingRefresh, admFundingType, admDealsRefresh, admDealView, admUserFunding, admOverviewRefresh, paintAdminOverview, loadAdmin, adminRows, summarize, viewAdmin, paintAdmin, adminDetail, admTab, exportCSV, admSection, paintNewsAdmin, newsNew, newsEdit, newsCancel, newsDel, paintAdRequests, adReqFilter, paintAdProducts, adpNew, adpEdit, adpCancel, adpDel, paintContent, contentTab, contentNew, contentEdit, contentCancel, contentDel, paintAdminDeals, admDealsFilter, paintAdminFunding, admFundingFilter, admFundingOpenRoom, admRoomDel, paintAdminMembers, admMembersFilter, paintAdminUsers, paintAdminSubscribers, admSubsFilter, admSubsDel, paintAdminContact, admContactFilter, paintAdminActivity, admDetPage, admActOpen, admActBack, admActPage, admActType, paintAdminRequests, admReqFilter, admReqAskReject, admReqApprove, admReqReject } from '../pages/Admin/Admin.js';
import { state, STORE } from './state.js';
import { faqToggle, pillarGo, countryGo, scrollFilm } from '../components/Page/Page.js';
import { deleteMyActivity, dashConsent } from './activity.js';
import { downloadActivity, setActFilter, setActPage, actCardPage } from '../pages/Activity/Activity.js';
import { toggleMotion } from './fx.js';
import { openMyListing } from './myListing.js';
import { toggleNotifs, openNotif, markAllNotifs } from './notifications.js';
import { IMG } from '../constant/images.js';

Object.assign(window, { newsView, contentView, admUserView, admDetPage, actCardPage, contentSeed, admSubsRefresh, admContactRefresh, admContactReply, admUsersRefresh, admUsersRoleFilter, admFundingRefresh, admFundingType, admDealsRefresh, admDealView, admUserFunding, admOverviewRefresh, paintAdminOverview, toggleIntro, introRespond, dealRespond, dealAdvance, dealWithdraw, fundEdit, fundToggle, fundDelete, fundEditOwn, fundCloseOwn, toggleNotifs, openNotif, markAllNotifs, openMyListing, faqToggle, pillarGo, countryGo, scrollFilm, deleteMyActivity, dashConsent, downloadActivity, setActFilter, setActPage, toggleMotion, ico, esc, bold, initialsOf, wc, load, save, img, photo, imgTag, fmtDate, fmtShort, isEmail, reqField, go, curBase, softRefresh, route, shared, myId, forms, allMembers, allFunding, myIntros, myDealStage, myDeals, record, publishListing, publishFunding, effectiveDark, toggleTheme, toast, renderChrome, closeMenu, subFooter, carousel, mountCarousels, adClick, adLeaderHTML, adSideHTML, adInlineHTML, ccChip, pIco, typeTag, ringHTML, mktCardHTML, fundRailHTML, heroSearch, heroChip, rankTab, viewHome, viewRegister, viewLogin, logout, viewDashboard, viewEditListing, quickSearch, viewSearch, runSearch, localMatch, renderMatches, viewDirectory, paintDir, viewMember, openVideo, openGallery, closeVideo, viewDeal, viewFunding, paintFund, viewNews, toggleNews, viewContact, loadAdmin, adminRows, summarize, viewAdmin, paintAdmin, adminDetail, admTab, exportCSV, admSection, paintNewsAdmin, newsNew, newsEdit, newsCancel, newsDel, paintAdRequests, adReqFilter, paintAdProducts, adpNew, adpEdit, adpCancel, adpDel, paintContent, contentTab, contentNew, contentEdit, contentCancel, contentDel, paintAdminDeals, admDealsFilter, paintAdminFunding, admFundingFilter, admFundingOpenRoom, admRoomDel, paintAdminMembers, admMembersFilter, paintAdminUsers, paintAdminSubscribers, admSubsFilter, admSubsDel, paintAdminContact, admContactFilter, paintAdminActivity, admActOpen, admActBack, admActPage, admActType, paintAdminRequests, admReqFilter, admReqAskReject, admReqApprove, admReqReject, state, STORE, IMG });
