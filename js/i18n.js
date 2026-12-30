// Customer-app translations (English, Bengali). Admin and delivery pages stay Bengali.
// Fish names are NOT translated here: they always show as "Bengali name (English name)".

export const LANGS = [["en", "English"], ["bn", "বাংলা"]];
const KEY = "taajify_lang";
let lang = "en";
try { const s = localStorage.getItem(KEY); if (LANGS.some(([c]) => c === s)) lang = s; } catch (e) { /* storage unavailable */ }

export const getLang = () => lang;
export function setLang(l) {
  if (!LANGS.some(([c]) => c === l)) return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch (e) { /* storage unavailable */ }
  if (typeof document !== "undefined") document.documentElement.lang = l;
}
if (typeof document !== "undefined") document.documentElement.lang = lang;

const D = {
  en: {
    tagline: "Book today, get it fresh tomorrow morning",
    "login.login": "Log in", "login.signup": "Sign up", "login.name": "Your name", "login.phone": "Mobile number",
    "login.phoneHint": "10-digit number", "login.pw": "Password", "login.pwNew": "Create a password", "login.showPw": "Show password", "login.create": "Create account", "login.language": "Language",
    "err.phone": "Enter a valid 10-digit mobile number", "err.pw": "Password must be at least 6 characters", "err.name": "Enter your name",
    "auth.bad": "Wrong phone number or password", "auth.exists": "An account already exists for this number, please log in",
    "auth.weak": "Password must be at least 6 characters", "auth.email": "Phone number is not valid",
    "auth.many": "Too many attempts, try again later", "auth.net": "No internet connection",
    "auth.off": "Email/Password login is not enabled in Firebase", "auth.other": "Something went wrong",
    loading: "Loading…", hello: "Hello", signin: "Sign in", "signin.cart": "Sign in to add to cart", "signin.wish": "Sign in to add to wishlist", "signin.int": "Sign in to continue", browse: "← Browse the shop",
    "login.email": "Email", "login.emailHint": "you@example.com", "login.forgot": "Forgot password?", "forgot.title": "Reset your password", "forgot.hint": "Enter the email you gave when you signed up. We will send a reset link.", "forgot.send": "Send reset link", "forgot.sent": "If this email is registered, a reset link is on its way. Please check your inbox and spam folder.", "forgot.back": "Back to login", "err.email2": "Enter a valid email",
    "pe.title": "Email for password reset", "pe.hint": "Add your email so you can reset your password if you forget it.", "pe.add": "Add email", "pe.sent": "We sent a confirmation link to your email. Open it to finish.", "pe.relogin": "Please log out, log in again, then add your email.", "pe.pending": "Confirmation pending for",
    "int.title": "Opening soon! Want to know when we start delivering?", "int.btn": "I'm interested", "int.thanks": "We will let you know when delivery starts.", closed: "New bookings are closed right now.",
    "search.ph": "Search… (Bengali or English)", all: "All", none: "No products added yet", nomatch: "Nothing found",
    out: "Not available", soon: "Coming soon", "nav.wish": "Wishlist", "wish.added": "Added to wishlist", "wish.view": "View all", "wish.title": "Your wishlist", "wish.empty": "No items in your wishlist yet. Tap the heart on any item.", add: "+ Add to cart", perKg: "/kg",
    "cat.fish": "Fish", "cat.chicken": "Chicken", "cat.veg": "Vegetables",
    "cat.label": "Category", "cat.mutton": "Mutton", "cat.meat": "Mutton",
    "prod.back": "← Back", "prod.similar": "You may also like", "prod.open": "View details",
    "cart.remarks": "Remarks (optional)", "cart.remarksPh": "e.g. less oil, cut into small pieces",
    "addr.far": "Sorry, we do not deliver to this location yet.", "addr.needPin": "Please tap \"Use my current location\" so we can check that we deliver to you.",
    "place.far": "Sorry, we do not deliver to this location yet.",
    "sheet.q": "How much do you need?", "sheet.price": "Price", "sheet.cancel": "Cancel", "sheet.update": "Update", "sheet.add": "Add to cart",
    "toast.added": "Added to cart",
    "nav.home": "Home", "nav.cart": "Cart", "nav.orders": "Orders", "nav.profile": "Profile",
    "cart.title": "Your cart", "cart.empty": "Your cart is empty", "cart.browse": "Order now", "cart.item": "This item",
    "cart.remove": "Remove", "cart.change": "Change", "cart.date": "Delivery date", "cart.tomorrow": "Tomorrow, ", "cart.slot": "Time (morning)",
    "cart.address": "Address", "cart.noaddr": "No address saved", "cart.editAddr": "Change address", "cart.setAddr": "Add address",
    "cart.payment": "Payment", "cart.prepaid": "Orders above {amount} must be prepaid via UPI.",
    "cart.sendTo": "Send {amount} to this UPI ID:", "cart.copy": "Copy", "cart.openUpi": "Open UPI app",
    "cart.utr": "UPI Transaction ID / UTR", "cart.utrEx": "e.g. 412345678901",
    "cart.noUpi": "UPI is not set up yet. You cannot order right now, please tell the shop.",
    "cart.fish": "Fish total", "cart.delivery": "Delivery charge", "cart.total": "Total",
    "cart.cutoff": "You can cancel until 4 AM on the delivery day.", "cart.place": "Place order", "copied": "Copied",
    "pay.cod": "Cash on delivery", "pay.upi_delivery": "UPI on delivery", "pay.upi_now": "UPI now",
    "place.closed": "Booking is closed right now", "place.missing": "Some items in your cart are unavailable, remove them",
    "place.addr": "Add your address first", "place.date": "Choose a delivery date", "place.slot": "Choose a delivery time",
    "place.dateClosed": "Booking is closed on that date", "place.noUpi": "UPI is not set up yet", "place.utr": "Enter a valid UPI Transaction ID",
    "place.denied": "Order failed: the booking deadline has passed or permission was denied", "place.fail": "Order failed, please try again",
    "done.title": "Order placed!", "done.no": "Order number", "done.total": "Total", "done.verify": "Status will update once your payment is verified.",
    "done.orders": "View my orders", "done.more": "Order more",
    "orders.title": "My orders", "orders.none": "No orders yet", "orders.cancel": "Cancel order", "orders.until": "until 4 AM on {date}",
    "orders.reorder": "Order again", "orders.confirmCancel": "Cancel this order?", "orders.cantCancel": "This order can no longer be cancelled",
    "orders.cancelled": "Order cancelled", "orders.cancelFail": "Could not cancel, the time may have passed",
    "rate.yours": "Your rating", "rate.ask": "How was the delivery?", "rate.thanks": "Thank you!", "rate.fail": "Rating was not saved",
    "reorder.none": "These items are not available now",
    "paytxt.refunded": "Refund has been sent", "paytxt.refund": "Money you paid will be refunded", "paytxt.paid": "✓ Payment received",
    "paytxt.verify": "Verifying UPI payment", "qty.custom": "Custom", "inst.btn": "Install App", "inst.title": "Install Taajify on your iPhone", "inst.s1": "Tap the Share icon at the bottom, the square with an arrow pointing up.", "inst.s2": "Scroll down and tap “Add to Home Screen”.", "inst.ok": "Got it", "resub.title": "Payment not received. Send the UTR or screenshot again", "resub.send": "Send", "resub.need": "Enter the UTR or add a screenshot", "resub.sent": "Sent, we will check again", "share": "Share", "share.copied": "Link copied", "qty.customKg": "Or type kg (minimum {min})", "qty.min": "Minimum {min}", "rev.avg": "Customer reviews", "paytxt.notrecv": "Payment not received. Please pay cash on delivery.", "rev.title": "Customer reviews", "rev.none": "No reviews yet", "paytxt.onDelivery": "pay at delivery",
    "st.placed": "Order placed", "st.at_market": "At the market", "st.out_for_delivery": "Out for delivery", "st.delivered": "Delivered", "st.cancelled": "Cancelled",
    "profile.title": "Profile", "profile.map": "View on map", "profile.wa": "Contact on WhatsApp", "profile.logout": "Log out",
    "profile.confirmLogout": "Log out?", "profile.language": "Language",
    "cart.or": "OR", "cart.proof": "Payment screenshot", "cart.proofRemove": "Remove", "cart.proofNote": "Enter the UTR or attach a screenshot (any one is required).",
    "place.proofNeed": "Enter the UTR or attach the payment screenshot",
    "profile.photo": "Change photo", "profile.photoFail": "Could not save the photo",
    "closed.on": "on {d}", "closed.range": "from {a} to {b}",
    "closed.notice": "⚠️ Our service will be unavailable {dates}. Bookings for these dates are closed. Sorry for the inconvenience.",
    "addr.title": "Delivery address", "addr.name": "Your name *", "addr.locate": "📍 Use my current location",
    "addr.locHint": "Sharing your location helps the delivery partner find you.", "addr.type": "Type",
    "addr.home": "Home", "addr.office": "Office", "addr.other": "Other", "addr.room": "Flat / room / building no. *",
    "addr.roomEx": "e.g. Flat 3B, Room 204", "addr.area": "Area and full address *", "addr.landmark": "Nearby landmark (optional)",
    "addr.save": "Save address", "addr.back": "Cancel", "addr.locOk": "✓ Location captured", "addr.finding": "finding address…",
    "addr.check": "check and correct the address below", "addr.manual": "type the address yourself", "addr.noGeo": "This phone does not support location",
    "addr.locating": "Finding location…", "addr.denied": "Location permission denied. Allow it in phone settings or type the address below.",
    "addr.locFail": "Could not get location, try again", "addr.needName": "Enter your name", "addr.needRoom": "Enter flat / room number",
    "addr.needArea": "Enter area and address", "addr.noPin": "Location pin not captured. Finding you may take longer without it. Save anyway?",
    "addr.saved": "Address saved", "addr.saveFail": "Could not save, try again",
    "cart.today": "Today, ", "cart.pickDate": "Pick another date", "cart.pickTime": "Or pick your own time", "cart.paidConfirm": "I have paid this amount",
    "place.paid": "Tick \"I have paid\" after sending the money",
    "cancel.title": "Cancel this order", "cancel.why": "Why are you cancelling?", "cancel.note": "Tell us more (optional)", "cancel.confirm": "Cancel order", "cancel.back": "Keep order",
    "reason.mistake": "Ordered by mistake", "reason.mind": "Changed my mind", "reason.wrong": "Wrong date or slot", "reason.other": "Other", "orders.reason": "Reason",
    "rate.taajify": "Rate the products (quality and freshness)", "rate.partner": "Rate the delivery partner", "rate.remarks": "Remarks (optional)", "rate.submit": "Submit review", "rate.pick": "Please give a star rating",
    kg: "kg", g: "g",
    days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  },
  bn: {
    tagline: "আগের দিন বুক করুন, পরদিন সকালে টাটকা পান",
    "login.login": "লগ ইন", "login.signup": "নতুন অ্যাকাউন্ট", "login.name": "আপনার নাম", "login.phone": "মোবাইল নম্বর",
    "login.phoneHint": "১০ ডিজিটের নম্বর", "login.pw": "পাসওয়ার্ড", "login.pwNew": "একটা পাসওয়ার্ড বানান", "login.showPw": "পাসওয়ার্ড দেখুন", "login.create": "অ্যাকাউন্ট খুলুন", "login.language": "ভাষা",
    "err.phone": "সঠিক ১০ ডিজিটের মোবাইল নম্বর দিন", "err.pw": "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন", "err.name": "নাম লিখুন",
    "auth.bad": "ফোন নম্বর বা পাসওয়ার্ড ভুল", "auth.exists": "এই নম্বরে আগেই অ্যাকাউন্ট আছে, লগ ইন করুন",
    "auth.weak": "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন", "auth.email": "ফোন নম্বর ঠিক নয়",
    "auth.many": "অনেকবার চেষ্টা হয়েছে, একটু পরে আবার চেষ্টা করুন", "auth.net": "ইন্টারনেট নেই",
    "auth.off": "Firebase-এ Email/Password লগ ইন চালু করা নেই", "auth.other": "কিছু একটা সমস্যা হয়েছে",
    loading: "লোড হচ্ছে…", hello: "নমস্কার", signin: "সাইন ইন", "signin.cart": "কার্টে যোগ করতে সাইন ইন করুন", "signin.wish": "উইশলিস্টে যোগ করতে সাইন ইন করুন", "signin.int": "চালিয়ে যেতে সাইন ইন করুন", browse: "← দোকান দেখুন",
    "login.email": "ইমেইল", "login.emailHint": "you@example.com", "login.forgot": "পাসওয়ার্ড ভুলে গেছেন?", "forgot.title": "পাসওয়ার্ড রিসেট করুন", "forgot.hint": "সাইন আপের সময় যে ইমেইল দিয়েছিলেন সেটা লিখুন। আমরা রিসেট লিংক পাঠাব।", "forgot.send": "রিসেট লিংক পাঠান", "forgot.sent": "ইমেইলটি নিবন্ধিত থাকলে রিসেট লিংক পাঠানো হয়েছে। ইনবক্স আর স্প্যাম ফোল্ডার দেখুন।", "forgot.back": "লগ ইনে ফিরুন", "err.email2": "সঠিক ইমেইল লিখুন",
    "pe.title": "পাসওয়ার্ড রিসেটের ইমেইল", "pe.hint": "ইমেইল যোগ করুন, পাসওয়ার্ড ভুলে গেলে রিসেট করতে পারবেন।", "pe.add": "ইমেইল যোগ করুন", "pe.sent": "আপনার ইমেইলে একটা কনফার্মেশন লিংক পাঠিয়েছি। ওটা খুলে শেষ করুন।", "pe.relogin": "অনুগ্রহ করে লগ আউট করে আবার লগ ইন করুন, তারপর ইমেইল যোগ করুন।", "pe.pending": "কনফার্মেশন বাকি:",
    "int.title": "খুব শীঘ্রই শুরু হচ্ছে! ডেলিভারি শুরু হলে জানতে চান?", "int.btn": "আমি আগ্রহী", "int.thanks": "ডেলিভারি শুরু হলে আপনাকে জানাব।", closed: "এখন নতুন বুকিং বন্ধ আছে।",
    "search.ph": "খুঁজুন… (বাংলা বা English)", all: "সব", none: "এখনো কোনো পণ্য যোগ হয়নি", nomatch: "কিছু পাওয়া যায়নি",
    out: "পাওয়া যাচ্ছে না", soon: "খুব শীঘ্রই আসছে", "nav.wish": "উইশলিস্ট", "wish.added": "উইশলিস্টে যোগ হয়েছে", "wish.view": "সব দেখুন", "wish.title": "আপনার উইশলিস্ট", "wish.empty": "উইশলিস্টে এখনো কিছু নেই। পছন্দের আইটেমে হার্টে চাপুন।", add: "+ কার্টে দিন", perKg: "/কেজি",
    "cat.fish": "মাছ", "cat.chicken": "মুরগি", "cat.veg": "সবজি",
    "cat.label": "ক্যাটাগরি", "cat.mutton": "মাটন", "cat.meat": "মাটন",
    "prod.back": "← ফিরে যান", "prod.similar": "আরও দেখুন", "prod.open": "বিস্তারিত দেখুন",
    "cart.remarks": "মন্তব্য (ঐচ্ছিক)", "cart.remarksPh": "যেমন: তেল কম, ছোট ছোট করে কাটা",
    "addr.far": "দুঃখিত, এই লোকেশনে এখনো আমাদের ডেলিভারি হয় না।", "addr.needPin": "ডেলিভারি করা যাবে কিনা দেখার জন্য \"আমার বর্তমান লোকেশন নিন\" বাটন চাপুন।",
    "place.far": "দুঃখিত, এই লোকেশনে এখনো আমাদের ডেলিভারি হয় না।",
    "sheet.q": "কতটুকু লাগবে?", "sheet.price": "দাম", "sheet.cancel": "বাদ দিন", "sheet.update": "আপডেট করুন", "sheet.add": "কার্টে যোগ করুন",
    "toast.added": "কার্টে যোগ হয়েছে",
    "nav.home": "হোম", "nav.cart": "কার্ট", "nav.orders": "অর্ডার", "nav.profile": "প্রোফাইল",
    "cart.title": "আপনার কার্ট", "cart.empty": "কার্ট খালি আছে", "cart.browse": "অর্ডার করুন", "cart.item": "পণ্যটি",
    "cart.remove": "সরান", "cart.change": "বদলান", "cart.date": "ডেলিভারির তারিখ", "cart.tomorrow": "কাল, ", "cart.slot": "সময় (সকাল)",
    "cart.address": "ঠিকানা", "cart.noaddr": "ঠিকানা সেভ করা নেই", "cart.editAddr": "ঠিকানা বদলান", "cart.setAddr": "ঠিকানা দিন",
    "cart.payment": "পেমেন্ট", "cart.prepaid": "{amount}-এর বেশি অর্ডার UPI-তে প্রিপেইড করতে হবে।",
    "cart.sendTo": "এই UPI ID-তে {amount} পাঠান:", "cart.copy": "কপি", "cart.openUpi": "UPI অ্যাপ খুলুন",
    "cart.utr": "UPI Transaction ID / UTR", "cart.utrEx": "যেমন 412345678901",
    "cart.noUpi": "UPI এখনো চালু হয়নি। এখন অর্ডার দিতে পারছেন না, দোকানে জানান।",
    "cart.fish": "মাছের দাম", "cart.delivery": "ডেলিভারি চার্জ", "cart.total": "মোট",
    "cart.cutoff": "অর্ডার ডেলিভারির দিন ভোর ৪টা পর্যন্ত ক্যান্সেল করা যাবে।", "cart.place": "অর্ডার করুন", copied: "কপি হয়েছে",
    "pay.cod": "ডেলিভারির সময় ক্যাশ", "pay.upi_delivery": "ডেলিভারির পর UPI", "pay.upi_now": "আগে UPI",
    "place.closed": "এখন বুকিং বন্ধ আছে", "place.missing": "কার্টের কিছু পণ্য আজ নেই, সরিয়ে দিন",
    "place.addr": "আগে ঠিকানা দিন", "place.date": "ডেলিভারির তারিখ বেছে নিন", "place.slot": "ডেলিভারির সময় বেছে নিন",
    "place.dateClosed": "ওই তারিখে বুকিং বন্ধ", "place.noUpi": "UPI এখনো চালু হয়নি", "place.utr": "সঠিক UPI Transaction ID লিখুন",
    "place.denied": "অর্ডার হয়নি: তারিখের সময়সীমা পেরিয়ে গেছে বা অনুমতি নেই", "place.fail": "অর্ডার হয়নি, আবার চেষ্টা করুন",
    "done.title": "অর্ডার হয়ে গেছে!", "done.no": "অর্ডার নম্বর", "done.total": "মোট", "done.verify": "পেমেন্ট যাচাই হলে স্ট্যাটাস বদলে যাবে।",
    "done.orders": "আমার অর্ডার দেখুন", "done.more": "আরও কিনুন",
    "orders.title": "আমার অর্ডার", "orders.none": "এখনো কোনো অর্ডার নেই", "orders.cancel": "ক্যান্সেল করুন", "orders.until": "{date} ভোর ৪টা পর্যন্ত",
    "orders.reorder": "আবার অর্ডার", "orders.confirmCancel": "এই অর্ডার ক্যান্সেল করবেন?", "orders.cantCancel": "এখন আর ক্যান্সেল করা যাবে না",
    "orders.cancelled": "অর্ডার ক্যান্সেল হয়েছে", "orders.cancelFail": "ক্যান্সেল হয়নি, সময় পেরিয়ে গেছে হয়তো",
    "rate.yours": "আপনার রেটিং", "rate.ask": "ডেলিভারি কেমন ছিল?", "rate.thanks": "ধন্যবাদ!", "rate.fail": "রেটিং সেভ হয়নি",
    "reorder.none": "এই পণ্যগুলো এখন নেই",
    "paytxt.refunded": "টাকা ফেরত দেওয়া হয়েছে", "paytxt.refund": "আগে পাঠানো টাকা ফেরত দেওয়া হবে", "paytxt.paid": "✓ পেমেন্ট পাওয়া গেছে",
    "paytxt.verify": "UPI পেমেন্ট যাচাই হচ্ছে", "qty.custom": "অন্য পরিমাণ", "inst.btn": "অ্যাপ ইনস্টল করুন", "inst.title": "আইফোনে Taajify ইনস্টল করুন", "inst.s1": "নিচের শেয়ার আইকনে চাপুন (চৌকো, ওপরে তীর)।", "inst.s2": "নিচে স্ক্রল করে “Add to Home Screen” চাপুন।", "inst.ok": "বুঝেছি", "resub.title": "পেমেন্ট পাইনি। আবার UTR বা স্ক্রিনশট দিন", "resub.send": "পাঠান", "resub.need": "UTR লিখুন বা স্ক্রিনশট দিন", "resub.sent": "পাঠানো হয়েছে, আবার দেখা হবে", "share": "শেয়ার", "share.copied": "লিংক কপি হয়েছে", "qty.customKg": "অথবা কেজি লিখুন (সর্বনিম্ন {min})", "qty.min": "সর্বনিম্ন {min}", "rev.avg": "কাস্টমার রিভিউ", "paytxt.notrecv": "পেমেন্ট আমাদের কাছে পৌঁছায়নি। ডেলিভারির সময় টাকা দিন।", "rev.title": "কাস্টমার রিভিউ", "rev.none": "এখনো কোনো রিভিউ নেই", "paytxt.onDelivery": "ডেলিভারির সময় দেবেন",
    "st.placed": "অর্ডার নেওয়া হয়েছে", "st.at_market": "বাজারে", "st.out_for_delivery": "ডেলিভারির পথে", "st.delivered": "পৌঁছে গেছে", "st.cancelled": "ক্যান্সেল",
    "profile.title": "প্রোফাইল", "profile.map": "ম্যাপে দেখুন", "profile.wa": "WhatsApp-এ যোগাযোগ", "profile.logout": "লগ আউট",
    "profile.confirmLogout": "লগ আউট করবেন?", "profile.language": "ভাষা",
    "cart.or": "অথবা", "cart.proof": "পেমেন্টের স্ক্রিনশট", "cart.proofRemove": "সরান", "cart.proofNote": "UTR লিখুন অথবা স্ক্রিনশট দিন (যেকোনো একটা দিতেই হবে)।",
    "place.proofNeed": "UTR লিখুন অথবা পেমেন্টের স্ক্রিনশট দিন",
    "profile.photo": "ছবি বদলান", "profile.photoFail": "ছবি সেভ হয়নি",
    "closed.on": "{d}", "closed.range": "{a} থেকে {b}",
    "closed.notice": "⚠️ {dates} আমাদের সার্ভিস বন্ধ থাকবে। এই দিনগুলোর জন্য বুকিং নেওয়া হবে না, অসুবিধার জন্য আমরা দুঃখিত।",
    "addr.title": "ডেলিভারির ঠিকানা", "addr.name": "আপনার নাম *", "addr.locate": "📍 আমার বর্তমান লোকেশন নিন",
    "addr.locHint": "লোকেশন দিলে ডেলিভারি বয় সহজে খুঁজে পাবে।", "addr.type": "ধরন",
    "addr.home": "বাড়ি", "addr.office": "অফিস", "addr.other": "অন্যান্য", "addr.room": "ফ্ল্যাট / রুম / বিল্ডিং নম্বর *",
    "addr.roomEx": "যেমন: ফ্ল্যাট 3B, রুম 204", "addr.area": "এলাকা ও পুরো ঠিকানা *", "addr.landmark": "কাছের চেনা জায়গা (ঐচ্ছিক)",
    "addr.save": "ঠিকানা সেভ করুন", "addr.back": "বাতিল", "addr.locOk": "✓ লোকেশন নেওয়া হয়েছে", "addr.finding": "ঠিকানা খোঁজা হচ্ছে…",
    "addr.check": "নিচের ঠিকানা দেখে ঠিক করে নিন", "addr.manual": "ঠিকানা নিজে লিখুন", "addr.noGeo": "এই ফোনে লোকেশন সাপোর্ট নেই",
    "addr.locating": "লোকেশন খোঁজা হচ্ছে…", "addr.denied": "লোকেশনের অনুমতি দেওয়া হয়নি। ফোনের সেটিংসে অনুমতি দিন, অথবা নিচে হাতে ঠিকানা লিখুন।",
    "addr.locFail": "লোকেশন পাওয়া যায়নি, আবার চেষ্টা করুন", "addr.needName": "নাম লিখুন", "addr.needRoom": "ফ্ল্যাট / রুম নম্বর লিখুন",
    "addr.needArea": "এলাকা ও ঠিকানা লিখুন", "addr.noPin": "লোকেশন পিন নেওয়া হয়নি। পিন ছাড়া ঠিকানা খুঁজতে দেরি হতে পারে। তবুও সেভ করবেন?",
    "addr.saved": "ঠিকানা সেভ হয়েছে", "addr.saveFail": "সেভ হয়নি, আবার চেষ্টা করুন",
    "cart.today": "আজ, ", "cart.pickDate": "অন্য তারিখ বাছুন", "cart.pickTime": "অথবা নিজের পছন্দের সময় বাছুন", "cart.paidConfirm": "আমি এই টাকা পাঠিয়েছি",
    "place.paid": "টাকা পাঠিয়ে \"আমি টাকা পাঠিয়েছি\" টিক দিন",
    "cancel.title": "অর্ডার ক্যান্সেল করুন", "cancel.why": "কেন ক্যান্সেল করছেন?", "cancel.note": "আরও কিছু বলুন (ঐচ্ছিক)", "cancel.confirm": "ক্যান্সেল করুন", "cancel.back": "অর্ডার থাক",
    "reason.mistake": "ভুল করে অর্ডার হয়ে গেছে", "reason.mind": "মত বদলেছে", "reason.wrong": "তারিখ বা সময় ভুল", "reason.other": "অন্য কারণ", "orders.reason": "কারণ",
    "rate.taajify": "প্রোডাক্টকে রেটিং দিন (মান ও তাজাভাব)", "rate.partner": "ডেলিভারি পার্টনারকে রেটিং দিন", "rate.remarks": "মন্তব্য (ঐচ্ছিক)", "rate.submit": "রিভিউ জমা দিন", "rate.pick": "স্টার দিন",
    kg: "কেজি", g: "গ্রাম",
    days: ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র", "শনি"],
    months: ["জানু", "ফেব্রু", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"]
  }
};

// t("cart.sendTo", { amount: "₹300" }); falls back to English, then to the key itself.
export function tr(l, key, vars) {
  let s = D[l][key] ?? D.en[key] ?? key;
  if (vars && typeof s === "string") for (const k in vars) s = s.split("{" + k + "}").join(vars[k]);
  return s;
}
export const t = (key, vars) => tr(lang, key, vars);

export function gramsLabel(g) {
  if (g >= 1000) {
    const kg = g / 1000;
    const n = Number.isInteger(kg) ? String(kg) : kg.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
    return n + " " + t("kg");
  }
  return g + " " + t("g");
}

export function dayMonth(dateStr) {
  const [, m, d] = dateStr.split("-").map(Number);
  return `${d} ${D[lang].months[m - 1]}`;
}

export function dateLabel(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${D[lang].days[dt.getUTCDay()]}, ${d} ${D[lang].months[m - 1]}`;
}

export function authErrorText(e, l = lang) {
  const t = (k) => tr(l, k);
  const c = e && e.code ? e.code : "";
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-login-credentials"].includes(c)) return t("auth.bad");
  if (c === "auth/email-already-in-use") return t("auth.exists");
  if (c === "auth/weak-password") return t("auth.weak");
  if (c === "auth/invalid-email") return t("auth.email");
  if (c === "auth/too-many-requests") return t("auth.many");
  if (c === "auth/network-request-failed") return t("auth.net");
  if (c === "auth/operation-not-allowed") return t("auth.off");
  return t("auth.other") + " (" + (c || (e && e.message) || "unknown") + ")";
}
