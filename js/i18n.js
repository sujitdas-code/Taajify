// Customer-app translations (English, Bengali, Hindi). Admin and delivery pages stay Bengali.
// Fish names are NOT translated here: they always show as "Bengali name (English name)".

export const LANGS = [["en", "English"], ["bn", "বাংলা"], ["hi", "हिन्दी"]];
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
    "login.phoneHint": "10-digit number", "login.pw": "Password", "login.create": "Create account", "login.language": "Language",
    "err.phone": "Enter a valid 10-digit mobile number", "err.pw": "Password must be at least 6 characters", "err.name": "Enter your name",
    "auth.bad": "Wrong phone number or password", "auth.exists": "An account already exists for this number, please log in",
    "auth.weak": "Password must be at least 6 characters", "auth.email": "Phone number is not valid",
    "auth.many": "Too many attempts, try again later", "auth.net": "No internet connection",
    "auth.off": "Email/Password login is not enabled in Firebase", "auth.other": "Something went wrong",
    loading: "Loading…", hello: "Hello", closed: "New bookings are closed right now.",
    "search.ph": "Search… (Bengali or English)", all: "All", none: "No products added yet", nomatch: "Nothing found",
    out: "Not today", add: "+ Add to cart", perKg: "/kg",
    "cat.fish": "Fish", "cat.chicken": "Chicken", "cat.meat": "Meat", "cat.veg": "Vegetables",
    "sheet.q": "How much do you need?", "sheet.price": "Price", "sheet.cancel": "Cancel", "sheet.update": "Update", "sheet.add": "Add to cart",
    "toast.added": "Added to cart",
    "nav.home": "Home", "nav.cart": "Cart", "nav.orders": "Orders", "nav.profile": "Profile",
    "cart.title": "Your cart", "cart.empty": "Your cart is empty", "cart.browse": "Browse fish", "cart.item": "This item",
    "cart.remove": "Remove", "cart.change": "Change", "cart.date": "Delivery date", "cart.tomorrow": "Tomorrow, ", "cart.slot": "Time (morning)",
    "cart.address": "Address", "cart.noaddr": "No address saved", "cart.editAddr": "Change address", "cart.setAddr": "Add address",
    "cart.payment": "Payment", "cart.prepaid": "Orders above {amount} must be prepaid via UPI.",
    "cart.sendTo": "Send {amount} to this UPI ID:", "cart.copy": "Copy", "cart.openUpi": "Open UPI app",
    "cart.utr": "UPI Transaction ID / UTR (optional)", "cart.utrEx": "e.g. 412345678901",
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
    "paytxt.verify": "Verifying UPI payment ({utr})", "paytxt.onDelivery": "pay at delivery",
    "st.placed": "Order placed", "st.at_market": "At the market", "st.out_for_delivery": "Out for delivery", "st.delivered": "Delivered", "st.cancelled": "Cancelled",
    "profile.title": "Profile", "profile.map": "View on map", "profile.wa": "Contact on WhatsApp", "profile.logout": "Log out",
    "profile.confirmLogout": "Log out?", "profile.language": "Language",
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
    "rate.taajify": "Rate Taajify (fish quality and service)", "rate.partner": "Rate the delivery partner", "rate.remarks": "Remarks (optional)", "rate.submit": "Submit review", "rate.pick": "Please give both star ratings",
    kg: "kg", g: "g",
    days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  },
  bn: {
    tagline: "আগের দিন বুক করুন, পরদিন সকালে টাটকা পান",
    "login.login": "লগ ইন", "login.signup": "নতুন অ্যাকাউন্ট", "login.name": "আপনার নাম", "login.phone": "মোবাইল নম্বর",
    "login.phoneHint": "১০ ডিজিটের নম্বর", "login.pw": "পাসওয়ার্ড", "login.create": "অ্যাকাউন্ট খুলুন", "login.language": "ভাষা",
    "err.phone": "সঠিক ১০ ডিজিটের মোবাইল নম্বর দিন", "err.pw": "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন", "err.name": "নাম লিখুন",
    "auth.bad": "ফোন নম্বর বা পাসওয়ার্ড ভুল", "auth.exists": "এই নম্বরে আগেই অ্যাকাউন্ট আছে, লগ ইন করুন",
    "auth.weak": "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন", "auth.email": "ফোন নম্বর ঠিক নয়",
    "auth.many": "অনেকবার চেষ্টা হয়েছে, একটু পরে আবার চেষ্টা করুন", "auth.net": "ইন্টারনেট নেই",
    "auth.off": "Firebase-এ Email/Password লগ ইন চালু করা নেই", "auth.other": "কিছু একটা সমস্যা হয়েছে",
    loading: "লোড হচ্ছে…", hello: "নমস্কার", closed: "এখন নতুন বুকিং বন্ধ আছে।",
    "search.ph": "খুঁজুন… (বাংলা বা English)", all: "সব", none: "এখনো কোনো পণ্য যোগ হয়নি", nomatch: "কিছু পাওয়া যায়নি",
    out: "আজ নেই", add: "+ কার্টে দিন", perKg: "/কেজি",
    "cat.fish": "মাছ", "cat.chicken": "মুরগি", "cat.meat": "মাংস", "cat.veg": "সবজি",
    "sheet.q": "কতটুকু লাগবে?", "sheet.price": "দাম", "sheet.cancel": "বাদ দিন", "sheet.update": "আপডেট করুন", "sheet.add": "কার্টে যোগ করুন",
    "toast.added": "কার্টে যোগ হয়েছে",
    "nav.home": "হোম", "nav.cart": "কার্ট", "nav.orders": "অর্ডার", "nav.profile": "প্রোফাইল",
    "cart.title": "আপনার কার্ট", "cart.empty": "কার্ট খালি আছে", "cart.browse": "মাছ দেখুন", "cart.item": "পণ্যটি",
    "cart.remove": "সরান", "cart.change": "বদলান", "cart.date": "ডেলিভারির তারিখ", "cart.tomorrow": "কাল, ", "cart.slot": "সময় (সকাল)",
    "cart.address": "ঠিকানা", "cart.noaddr": "ঠিকানা সেভ করা নেই", "cart.editAddr": "ঠিকানা বদলান", "cart.setAddr": "ঠিকানা দিন",
    "cart.payment": "পেমেন্ট", "cart.prepaid": "{amount}-এর বেশি অর্ডার UPI-তে প্রিপেইড করতে হবে।",
    "cart.sendTo": "এই UPI ID-তে {amount} পাঠান:", "cart.copy": "কপি", "cart.openUpi": "UPI অ্যাপ খুলুন",
    "cart.utr": "UPI Transaction ID / UTR (ঐচ্ছিক)", "cart.utrEx": "যেমন 412345678901",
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
    "paytxt.verify": "UPI পেমেন্ট যাচাই হচ্ছে ({utr})", "paytxt.onDelivery": "ডেলিভারির সময় দেবেন",
    "st.placed": "অর্ডার নেওয়া হয়েছে", "st.at_market": "বাজারে", "st.out_for_delivery": "ডেলিভারির পথে", "st.delivered": "পৌঁছে গেছে", "st.cancelled": "ক্যান্সেল",
    "profile.title": "প্রোফাইল", "profile.map": "ম্যাপে দেখুন", "profile.wa": "WhatsApp-এ যোগাযোগ", "profile.logout": "লগ আউট",
    "profile.confirmLogout": "লগ আউট করবেন?", "profile.language": "ভাষা",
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
    "rate.taajify": "Taajify-কে রেটিং দিন (মাছের মান ও সার্ভিস)", "rate.partner": "ডেলিভারি পার্টনারকে রেটিং দিন", "rate.remarks": "মন্তব্য (ঐচ্ছিক)", "rate.submit": "রিভিউ জমা দিন", "rate.pick": "দুটোতেই স্টার দিন",
    kg: "কেজি", g: "গ্রাম",
    days: ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র", "শনি"],
    months: ["জানু", "ফেব্রু", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"]
  },
  hi: {
    tagline: "एक दिन पहले बुक करें, अगली सुबह ताज़ा पाएँ",
    "login.login": "लॉग इन", "login.signup": "नया अकाउंट", "login.name": "आपका नाम", "login.phone": "मोबाइल नंबर",
    "login.phoneHint": "10 अंकों का नंबर", "login.pw": "पासवर्ड", "login.create": "अकाउंट बनाएँ", "login.language": "भाषा",
    "err.phone": "सही 10 अंकों का मोबाइल नंबर दें", "err.pw": "पासवर्ड कम से कम 6 अक्षर का दें", "err.name": "नाम लिखें",
    "auth.bad": "फ़ोन नंबर या पासवर्ड गलत है", "auth.exists": "इस नंबर पर अकाउंट पहले से है, लॉग इन करें",
    "auth.weak": "पासवर्ड कम से कम 6 अक्षर का दें", "auth.email": "फ़ोन नंबर सही नहीं है",
    "auth.many": "बहुत बार कोशिश हो चुकी है, थोड़ी देर बाद फिर कोशिश करें", "auth.net": "इंटरनेट नहीं है",
    "auth.off": "Firebase में Email/Password लॉग इन चालू नहीं है", "auth.other": "कुछ गड़बड़ हो गई",
    loading: "लोड हो रहा है…", hello: "नमस्ते", closed: "अभी नई बुकिंग बंद है।",
    "search.ph": "खोजें… (बांग्ला या English)", all: "सभी", none: "अभी कोई सामान नहीं जुड़ा", nomatch: "कुछ नहीं मिला",
    out: "आज नहीं है", add: "+ कार्ट में डालें", perKg: "/किलो",
    "cat.fish": "मछली", "cat.chicken": "चिकन", "cat.meat": "मटन", "cat.veg": "सब्ज़ी",
    "sheet.q": "कितना चाहिए?", "sheet.price": "कीमत", "sheet.cancel": "रहने दें", "sheet.update": "अपडेट करें", "sheet.add": "कार्ट में जोड़ें",
    "toast.added": "कार्ट में जोड़ दिया",
    "nav.home": "होम", "nav.cart": "कार्ट", "nav.orders": "ऑर्डर", "nav.profile": "प्रोफ़ाइल",
    "cart.title": "आपका कार्ट", "cart.empty": "कार्ट खाली है", "cart.browse": "मछली देखें", "cart.item": "यह सामान",
    "cart.remove": "हटाएँ", "cart.change": "बदलें", "cart.date": "डिलीवरी की तारीख", "cart.tomorrow": "कल, ", "cart.slot": "समय (सुबह)",
    "cart.address": "पता", "cart.noaddr": "पता सेव नहीं है", "cart.editAddr": "पता बदलें", "cart.setAddr": "पता दें",
    "cart.payment": "पेमेंट", "cart.prepaid": "{amount} से ज़्यादा के ऑर्डर UPI से प्रीपेड करने होंगे।",
    "cart.sendTo": "इस UPI ID पर {amount} भेजें:", "cart.copy": "कॉपी", "cart.openUpi": "UPI ऐप खोलें",
    "cart.utr": "UPI Transaction ID / UTR (वैकल्पिक)", "cart.utrEx": "जैसे 412345678901",
    "cart.noUpi": "UPI अभी चालू नहीं हुआ है। अभी ऑर्डर नहीं दे सकते, दुकान को बताएँ।",
    "cart.fish": "मछली की कीमत", "cart.delivery": "डिलीवरी चार्ज", "cart.total": "कुल",
    "cart.cutoff": "डिलीवरी वाले दिन सुबह 4 बजे तक ऑर्डर कैंसल कर सकते हैं।", "cart.place": "ऑर्डर करें", copied: "कॉपी हो गया",
    "pay.cod": "डिलीवरी पर कैश", "pay.upi_delivery": "डिलीवरी पर UPI", "pay.upi_now": "अभी UPI",
    "place.closed": "अभी बुकिंग बंद है", "place.missing": "कार्ट की कुछ चीज़ें आज उपलब्ध नहीं, उन्हें हटाएँ",
    "place.addr": "पहले पता दें", "place.date": "डिलीवरी की तारीख चुनें", "place.slot": "डिलीवरी का समय चुनें",
    "place.dateClosed": "उस तारीख पर बुकिंग बंद है", "place.noUpi": "UPI अभी चालू नहीं हुआ", "place.utr": "सही UPI Transaction ID लिखें",
    "place.denied": "ऑर्डर नहीं हुआ: समय सीमा निकल गई या अनुमति नहीं है", "place.fail": "ऑर्डर नहीं हुआ, फिर कोशिश करें",
    "done.title": "ऑर्डर हो गया!", "done.no": "ऑर्डर नंबर", "done.total": "कुल", "done.verify": "पेमेंट की जाँच होते ही स्टेटस बदल जाएगा।",
    "done.orders": "मेरे ऑर्डर देखें", "done.more": "और खरीदें",
    "orders.title": "मेरे ऑर्डर", "orders.none": "अभी कोई ऑर्डर नहीं", "orders.cancel": "कैंसल करें", "orders.until": "{date} सुबह 4 बजे तक",
    "orders.reorder": "फिर से ऑर्डर", "orders.confirmCancel": "यह ऑर्डर कैंसल करें?", "orders.cantCancel": "अब कैंसल नहीं हो सकता",
    "orders.cancelled": "ऑर्डर कैंसल हो गया", "orders.cancelFail": "कैंसल नहीं हुआ, शायद समय निकल गया",
    "rate.yours": "आपकी रेटिंग", "rate.ask": "डिलीवरी कैसी रही?", "rate.thanks": "धन्यवाद!", "rate.fail": "रेटिंग सेव नहीं हुई",
    "reorder.none": "ये चीज़ें अभी उपलब्ध नहीं हैं",
    "paytxt.refunded": "पैसे वापस कर दिए गए", "paytxt.refund": "पहले भेजे गए पैसे वापस किए जाएँगे", "paytxt.paid": "✓ पेमेंट मिल गया",
    "paytxt.verify": "UPI पेमेंट की जाँच हो रही है ({utr})", "paytxt.onDelivery": "डिलीवरी पर दें",
    "st.placed": "ऑर्डर मिला", "st.at_market": "बाज़ार में", "st.out_for_delivery": "डिलीवरी के लिए निकला", "st.delivered": "पहुँच गया", "st.cancelled": "कैंसल",
    "profile.title": "प्रोफ़ाइल", "profile.map": "मैप पर देखें", "profile.wa": "WhatsApp पर संपर्क करें", "profile.logout": "लॉग आउट",
    "profile.confirmLogout": "लॉग आउट करें?", "profile.language": "भाषा",
    "addr.title": "डिलीवरी का पता", "addr.name": "आपका नाम *", "addr.locate": "📍 मेरी मौजूदा लोकेशन लें",
    "addr.locHint": "लोकेशन देने से डिलीवरी वाले को आपको ढूँढना आसान होगा।", "addr.type": "प्रकार",
    "addr.home": "घर", "addr.office": "ऑफ़िस", "addr.other": "अन्य", "addr.room": "फ़्लैट / कमरा / बिल्डिंग नंबर *",
    "addr.roomEx": "जैसे: फ़्लैट 3B, कमरा 204", "addr.area": "इलाका और पूरा पता *", "addr.landmark": "पास की पहचान की जगह (वैकल्पिक)",
    "addr.save": "पता सेव करें", "addr.back": "रद्द करें", "addr.locOk": "✓ लोकेशन मिल गई", "addr.finding": "पता खोजा जा रहा है…",
    "addr.check": "नीचे का पता देखकर ठीक कर लें", "addr.manual": "पता खुद लिखें", "addr.noGeo": "इस फ़ोन में लोकेशन सपोर्ट नहीं है",
    "addr.locating": "लोकेशन खोजी जा रही है…", "addr.denied": "लोकेशन की अनुमति नहीं दी गई। फ़ोन सेटिंग में अनुमति दें, या नीचे पता खुद लिखें।",
    "addr.locFail": "लोकेशन नहीं मिली, फिर कोशिश करें", "addr.needName": "नाम लिखें", "addr.needRoom": "फ़्लैट / कमरा नंबर लिखें",
    "addr.needArea": "इलाका और पता लिखें", "addr.noPin": "लोकेशन पिन नहीं ली गई। बिना पिन के पता खोजने में देर हो सकती है। फिर भी सेव करें?",
    "addr.saved": "पता सेव हो गया", "addr.saveFail": "सेव नहीं हुआ, फिर कोशिश करें",
    "cart.today": "आज, ", "cart.pickDate": "दूसरी तारीख चुनें", "cart.pickTime": "या अपनी पसंद का समय चुनें", "cart.paidConfirm": "मैंने यह रकम भेज दी है",
    "place.paid": "पैसे भेजकर \"मैंने रकम भेज दी है\" पर टिक करें",
    "cancel.title": "ऑर्डर कैंसल करें", "cancel.why": "कैंसल क्यों कर रहे हैं?", "cancel.note": "और बताएँ (वैकल्पिक)", "cancel.confirm": "कैंसल करें", "cancel.back": "ऑर्डर रहने दें",
    "reason.mistake": "गलती से ऑर्डर हो गया", "reason.mind": "मन बदल गया", "reason.wrong": "तारीख या समय गलत", "reason.other": "अन्य", "orders.reason": "कारण",
    "rate.taajify": "Taajify को रेटिंग दें (मछली की क्वालिटी और सर्विस)", "rate.partner": "डिलीवरी पार्टनर को रेटिंग दें", "rate.remarks": "टिप्पणी (वैकल्पिक)", "rate.submit": "रिव्यू जमा करें", "rate.pick": "दोनों के लिए स्टार दें",
    kg: "किलो", g: "ग्राम",
    days: ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"],
    months: ["जन", "फ़र", "मार्च", "अप्रै", "मई", "जून", "जुला", "अग", "सित", "अक्टू", "नव", "दिस"]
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
