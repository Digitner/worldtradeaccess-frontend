/* eslint-disable */
import { IMG } from '../../constant/images.js';
import { NAVITEMS } from '../../constant/navigation.js';
import { effectiveDark, toggleTheme } from '../../themes/theme.js';
import { $, $$, esc, ico, initialsOf } from '../../utils/helpers.js';
import { go } from '../../utils/router.js';
import { STORE, state } from '../../utils/state.js';
import LocalStorage from '../../config/LocalStorage.js';
import { bellHTML, paintBell, startNotifs, stopNotifs } from '../../utils/notifications.js';
import { curHash } from '../../utils/nav.js';

/**
 * Redraw the header (login/dashboard buttons, active link) for the current user and route.
 */
export function renderChrome(){
  const active=curHash();
  $("#navlinks").innerHTML=NAVITEMS.map(([h,l,i])=>`<a href="${h}" class="${active.startsWith(h)?"active":""}" ${active.startsWith(h)?'aria-current="page"':""}>${ico(i)}${l}</a>`).join("");
  const loggedIn = LocalStorage.isLoggedIn() || !!state.USER;
  const isAdmin = LocalStorage.isAdmin() || STORE.canAdmin;
  $("#mobileMenu").innerHTML=[["#/","Home","home"],...NAVITEMS,...(loggedIn?(isAdmin?[]:[["#/dashboard","Dashboard","grid"],["#/activity","My activity","eye"]]):[["#/login","Log in","login"],["#/register","Become a member","user"]]),...(isAdmin?[["#/admin","Admin console","shield"]]:[])].map(([h,l,i])=>`<a href="${h}" class="${active===h||(h!=="#/"&&active.startsWith(h))?"active":""}">${ico(i)}${l}</a>`).join("")+(loggedIn?`<button class="mm-theme" onclick="logout()">${ico("logout")}Log out</button>`:"")+`<button class="mm-theme" onclick="toggleTheme()">${ico(effectiveDark()?"sun":"moon")}Switch to ${effectiveDark()?"light":"dark"} mode</button>`;
  const themeBtn=`<button class="icon-btn" onclick="toggleTheme()" aria-label="Switch to ${effectiveDark()?"light":"dark"} mode">${ico(effectiveDark()?"sun":"moon")}</button>`;
  const home=isAdmin?"#/admin":"#/dashboard";
  const adminBtn=isAdmin?`<button class="icon-btn hide-sm" onclick="go('#/admin')" aria-label="Admin console" title="Admin console">${ico("shield")}</button>`:"";
  const user = state.USER || LocalStorage.userDetails || null;
  const avatarInner = user?.image_url
    ? `<img src="${esc(user.image_url)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`
    : esc(initialsOf(user?.contact_person||user?.person||user?.company_name||user?.name||user?.full_name||user?.email||"?"));
  $("#authbox").innerHTML=user
    ?`${adminBtn}<button class="btn btn-ghost btn-sm hide-sm" aria-label="Dashboard" title="Dashboard" onclick="go('${home}')">${ico("grid")}Dashboard</button>${isAdmin?"":`<button class="btn btn-ghost btn-sm hide-sm" aria-label="My activity" title="My activity" onclick="go('#/activity')">${ico("eye")}My activity</button>`}${bellHTML()}<button class="btn btn-ghost btn-sm hide-sm" aria-label="Log out" title="Log out" onclick="logout()">${ico("logout")}Log out</button><button class="avatar" onclick="go('${home}')" aria-label="Your dashboard" style="${user.image_url?"padding:0;overflow:hidden":""}">${avatarInner}</button>${themeBtn}`
    :`${adminBtn}<button class="btn btn-ghost btn-sm hide-sm" onclick="go('#/login')">Log in</button><button class="btn btn-primary btn-sm" onclick="go('#/register')"><span class="hide-sm">Become a member</span><span class="show-sm">Join</span></button>${themeBtn}`;
  if(user) startNotifs(); else stopNotifs();
  paintBell();
  $("#hamb").innerHTML=ico("menu");
  $$("[data-logo]").forEach(i=>{if(IMG.logo){i.src=IMG.logo;i.hidden=false;}});
  $$("[data-logo-div]").forEach(d=>d.hidden=!IMG.logo);
}

/**
 * Close the mobile menu.
 */
export function closeMenu(){$("#mobileMenu").classList.remove("open");$("#hamb").setAttribute("aria-expanded","false");}

/**
 * Wire the navbar buttons (menu, theme).
 */
export function initNavbar(){
$("#hamb").onclick=()=>{const o=$("#mobileMenu").classList.toggle("open");$("#hamb").setAttribute("aria-expanded",o?"true":"false");};

/* ================= router ================= */
}
