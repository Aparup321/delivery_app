export type Language = 'en' | 'hi' | 'bn'

export type TranslationVars = Record<string, string | number>

export const languageOptions: Array<{ value: Language; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी (Hindi)' },
  { value: 'bn', label: 'বাংলা (Bengali)' },
]

export const languageLocale: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  bn: 'bn-IN',
}

/**
 * English copy is the lookup key, so any missing translation falls back to the
 * English string instead of showing a raw key. Values may contain {placeholders}
 * which are filled by translate().
 */
const hindi: Record<string, string> = {
  Home: 'होम',
  Orders: 'ऑर्डर',
  History: 'इतिहास',
  Earnings: 'कमाई',
  Profile: 'प्रोफ़ाइल',
  Continue: 'जारी रखें',
  Back: 'वापस',
  Edit: 'बदलें',
  Upload: 'अपलोड',
  Accept: 'स्वीकार करें',
  Reject: 'अस्वीकार करें',
  Contact: 'संपर्क करें',
  'Report issue': 'समस्या बताएं',
  'Customer contact is not available for this delivery.':
    'इस डिलीवरी के लिए ग्राहक का संपर्क उपलब्ध नहीं है।',
  'Collect {amount}': '{amount} वसूल करें',
  'Customer contact is not shared for this delivery. Use support if you need help.':
    'इस डिलीवरी के लिए ग्राहक का संपर्क साझा नहीं किया गया है। मदद चाहिए तो सहायता का उपयोग करें।',
  'Recipient name (optional)': 'प्राप्तकर्ता का नाम (वैकल्पिक)',
  'Who received the order?': 'ऑर्डर किसने लिया?',
  'Handover note (optional)': 'हैंडओवर नोट (वैकल्पिक)',
  'Gate, floor or a short handover note': 'गेट, फ्लोर या छोटा हैंडओवर नोट',
  'Follow my location': 'मेरे स्थान का पीछा करें',
  'Share location now': 'अभी स्थान साझा करें',
  'Stop following my location': 'मेरे स्थान का पीछा करना बंद करें',
  Cancel: 'रद्द करें',
  'Why are you rejecting this request?': 'आप यह अनुरोध क्यों अस्वीकार कर रहे हैं?',
  'The reason helps operations reassign the delivery.': 'कारण से संचालन टीम को डिलीवरी दोबारा सौंपने में मदद मिलती है।',
  'Rejection reason': 'अस्वीकार करने का कारण',
  'Too far away': 'बहुत दूर है',
  'Vehicle issue': 'वाहन की समस्या',
  'Already on a delivery': 'पहले से डिलीवरी पर हूं',
  Other: 'अन्य',
  Reason: 'कारण',
  'Short reason': 'छोटा कारण',
  'Reject request': 'अनुरोध अस्वीकार करें',
  'Dark mode': 'डार्क मोड',
  'Switch between the light and dark interface':
    'लाइट और डार्क इंटरफ़ेस के बीच स्विच करें',
  'Switch to dark mode': 'डार्क मोड पर स्विच करें',
  'Switch to light mode': 'लाइट मोड पर स्विच करें',
  'Alert sound & vibration': 'अलर्ट ध्वनि और कंपन',
  'Play a sound and vibrate for new requests': 'नए अनुरोधों पर ध्वनि और कंपन करें',
  'Enter document numbers for manual verification': 'मैन्युअल सत्यापन के लिए दस्तावेज़ संख्याएं दर्ज करें',
  'Manual review': 'मैन्युअल समीक्षा',
  'Document number only · manual verification': 'केवल दस्तावेज़ संख्या · मैन्युअल सत्यापन',
  'Document numbers are reviewed manually in this build.': 'इस बिल्ड में दस्तावेज़ संख्याओं की मैन्युअल समीक्षा की जाती है।',
  'Go online': 'ऑनलाइन जाएं',
  'Back to home': 'होम पर वापस जाएं',
  'View all': 'सभी देखें',
  'View requests': 'अनुरोध देखें',
  Pending: 'लंबित',
  Submitted: 'जमा किया गया',
  'Under review': 'समीक्षा में',
  Approved: 'स्वीकृत',
  Rejected: 'अस्वीकृत',
  Cancelled: 'रद्द',
  Completed: 'पूर्ण',
  Delivered: 'डिलीवर हुआ',
  Open: 'खुला',
  Paid: 'भुगतान हुआ',
  Processing: 'प्रक्रिया में',
  Recorded: 'दर्ज',
  Earned: 'कमाया',
  'Based on completed deliveries': 'पूरी हुई डिलीवरी के आधार पर',
  'Last 7 days': 'पिछले 7 दिन',
  'Last 30 days': 'पिछले 30 दिन',
  'This month, by date range': 'इस महीने, तारीख सीमा के अनुसार',
  'Earnings bar chart': 'कमाई का बार चार्ट',
  'Earnings for {range}': '{range} की कमाई',
  'Completed deliveries in this range': 'इस अवधि की पूरी डिलीवरी',
  'No completed deliveries in this range.': 'इस अवधि में कोई पूरी डिलीवरी नहीं है।',
  Clear: 'साफ़ करें',
  'No completed deliveries in this period.': 'इस अवधि में कोई पूरी डिलीवरी नहीं है।',
  'Completed deliveries in this period will appear here.': 'इस अवधि की पूरी डिलीवरी यहां दिखाई देंगी।',
  'No payouts recorded yet. Earnings are tracked from completed deliveries; payout settlement is not connected.':
    'अभी कोई भुगतान दर्ज नहीं है। कमाई पूरी डिलीवरी से दर्ज होती है; भुगतान निपटान अभी जुड़ा नहीं है।',
  'Earnings are calculated from completed deliveries in this app. Payout settlement and incentives are separate integrations.':
    'कमाई इस ऐप में पूरी हुई डिलीवरी से निकाली जाती है। भुगतान निपटान और प्रोत्साहन अलग इंटीग्रेशन हैं।',
  Expired: 'समाप्त',
  'Not available': 'उपलब्ध नहीं',
  'Not added': 'जोड़ा नहीं गया',
  Uploaded: 'अपलोड किया गया',
  Missing: 'अनुपलब्ध',
  Demo: 'डेमो',
  'Next step': 'अगला चरण',
  'Delivery partner app': 'डिलीवरी पार्टनर ऐप',
  'On demand': 'ऑन डिमांड',
  'Your city': 'आपका शहर',
  'Sign in': 'साइन इन',
  'Use the mobile number linked to your partner account.':
    'अपने पार्टनर खाते से जुड़ा मोबाइल नंबर इस्तेमाल करें।',
  'Mobile number': 'मोबाइल नंबर',
  'We will send a 6-digit verification code.':
    'हम 6 अंकों का सत्यापन कोड भेजेंगे।',
  'Send OTP': 'OTP भेजें',
  'Prototype build: verification codes are simulated and no SMS is sent.':
    'प्रोटोटाइप बिल्ड: सत्यापन कोड नकली हैं और कोई SMS नहीं भेजा जाता।',
  'Enter a valid 10-digit mobile number.':
    'मान्य 10 अंकों का मोबाइल नंबर डालें।',
  'Indian mobile numbers start with 6, 7, 8 or 9.':
    'भारतीय मोबाइल नंबर 6, 7, 8 या 9 से शुरू होते हैं।',
  'Verify your number': 'अपना नंबर सत्यापित करें',
  'We sent a {length}-digit code to {phone}.':
    'हमने {phone} पर {length} अंकों का कोड भेजा है।',
  'Verification code': 'सत्यापन कोड',
  'Verify and continue': 'सत्यापित करें और जारी रखें',
  'Change number': 'नंबर बदलें',
  'Back to mobile number': 'मोबाइल नंबर पर वापस जाएं',
  'Resend in {seconds}s': '{seconds} सेकंड में फिर भेजें',
  'Resend code': 'कोड फिर भेजें',
  'No SMS is sent in this prototype. Use the code {code}.':
    'इस प्रोटोटाइप में SMS नहीं भेजा जाता। कोड {code} इस्तेमाल करें।',
  'Enter the {length}-digit code to continue.':
    'जारी रखने के लिए {length} अंकों का कोड डालें।',
  'This code has expired. Resend a new code to continue.':
    'यह कोड समाप्त हो गया है। जारी रखने के लिए नया कोड भेजें।',
  'That code is not correct. Check the digits and try again.':
    'यह कोड सही नहीं है। अंक जांचें और फिर कोशिश करें।',
  Partner: 'पार्टनर',
  'Active delivery': 'सक्रिय डिलीवरी',
  Grocery: 'किराना',
  Restaurant: 'रेस्टोरेंट',
  Prepaid: 'प्रीपेड',
  Cash: 'नकद',
  'Delivery partner': 'डिलीवरी पार्टनर',
  'Open profile': 'प्रोफ़ाइल खोलें',
  Notifications: 'सूचनाएं',
  'Notifications, {count} unread': '{count} अपठित सूचनाएं',
  'You are Online': 'आप ऑनलाइन हैं',
  'You are Offline': 'आप ऑफ़लाइन हैं',
  'Receiving delivery requests': 'डिलीवरी अनुरोध मिल रहे हैं',
  'Go online to receive requests': 'अनुरोध पाने के लिए ऑनलाइन जाएं',
  Availability: 'उपलब्धता',
  'Continue setup': 'सेटअप जारी रखें',
  'Track status': 'स्थिति देखें',
  'Continue delivery': 'डिलीवरी जारी रखें',
  Deliveries: 'डिलीवरी',
  Rating: 'रेटिंग',
  'Quick actions': 'त्वरित कार्य',
  'Find requests': 'अनुरोध खोजें',
  'My orders': 'मेरे ऑर्डर',
  Support: 'सहायता',
  'New requests': 'नए अनुरोध',
  '{count} waiting': '{count} प्रतीक्षारत',
  Offline: 'ऑफ़लाइन',
  'No requests right now. Stay online to get the next job.':
    'अभी कोई अनुरोध नहीं। अगला काम पाने के लिए ऑनलाइन रहें।',
  'Turn on availability to start receiving nearby grocery and restaurant requests.':
    'पास के किराना और रेस्टोरेंट अनुरोध पाने के लिए उपलब्धता चालू करें।',
  'Application pending': 'आवेदन लंबित',
  'Finish your partner setup and submit it for verification.':
    'पार्टनर सेटअप पूरा करें और सत्यापन के लिए जमा करें।',
  'Application submitted': 'आवेदन जमा हुआ',
  'We received your details and documents. Verification starts next.':
    'हमें आपका विवरण और दस्तावेज मिल गए। अब सत्यापन शुरू होगा।',
  'Application under review': 'आवेदन समीक्षा में',
  'The verification team is checking your documents. This usually takes one working day.':
    'सत्यापन टीम आपके दस्तावेज जांच रही है। इसमें आमतौर पर एक कार्यदिवस लगता है।',
  'Application approved': 'आवेदन स्वीकृत',
  'Your partner account is approved. You can go online and receive delivery requests.':
    'आपका पार्टनर खाता स्वीकृत है। आप ऑनलाइन जाकर डिलीवरी अनुरोध पा सकते हैं।',
  'Application rejected': 'आवेदन अस्वीकृत',
  'Your application was not approved. Review the reason and contact support to continue.':
    'आपका आवेदन स्वीकृत नहीं हुआ। कारण देखें और आगे बढ़ने के लिए सहायता से संपर्क करें।',
  'Requests, active jobs and completed work':
    'अनुरोध, सक्रिय काम और पूर्ण कार्य',
  'Delivery views': 'डिलीवरी दृश्य',
  Available: 'उपलब्ध',
  Active: 'सक्रिय',
  'You are offline': 'आप ऑफ़लाइन हैं',
  'Go online to receive nearby grocery and restaurant requests.':
    'पास के किराना और रेस्टोरेंट अनुरोध पाने के लिए ऑनलाइन जाएं।',
  'No new requests': 'कोई नया अनुरोध नहीं',
  'When you are online, nearby grocery and restaurant requests will appear here.':
    'ऑनलाइन होने पर पास के किराना और रेस्टोरेंट अनुरोध यहां दिखेंगे।',
  'No active delivery': 'कोई सक्रिय डिलीवरी नहीं',
  'Accept a request from the Available tab to start a delivery.':
    'डिलीवरी शुरू करने के लिए उपलब्ध टैब से अनुरोध स्वीकार करें।',
  'Open active delivery': 'सक्रिय डिलीवरी खोलें',
  Batch: 'बैच',
  orders: 'ऑर्डर',
  '{count} orders': '{count} ऑर्डर',
  'Accepting applies to all {count} orders in this batch.':
    'स्वीकार करने पर इस बैच के सभी {count} ऑर्डर स्वीकार होंगे।',
  'Waiting for the rest of a batch before it can be accepted.':
    'स्वीकार करने से पहले बाकी बैच ऑर्डर का इंतजार है।',
  'This batch has more orders than you can carry at once.':
    'इस बैच में एक बार में ले जा सकने वाले ऑर्डर से अधिक हैं।',
  'This batch is incomplete. Wait for every order before accepting it.':
    'यह बैच अधूरा है। स्वीकार करने से पहले सभी ऑर्डर का इंतजार करें।',
  'This batch is incomplete. Wait for every order before rejecting it.':
    'यह बैच अधूरा है। अस्वीकार करने से पहले सभी ऑर्डर का इंतजार करें।',
  'Batch requests need a live Firebase session.':
    'बैच अनुरोधों के लिए लाइव Firebase सत्र आवश्यक है।',
  'A batch needs at least two orders. Refresh the request list.':
    'बैच में कम से कम दो ऑर्डर होने चाहिए। अनुरोध सूची रीफ़्रेश करें।',
  'These orders do not belong to the same batch. Refresh the request list.':
    'ये ऑर्डर एक ही बैच के नहीं हैं। अनुरोध सूची रीफ़्रेश करें।',
  'This batch changed before it could be accepted. Refresh the request list.':
    'स्वीकार करने से पहले यह बैच बदल गया। अनुरोध सूची रीफ़्रेश करें।',
  'This batch changed before it could be rejected. Refresh the request list.':
    'अस्वीकार करने से पहले यह बैच बदल गया। अनुरोध सूची रीफ़्रेश करें।',
  'This batch is no longer available for acceptance.':
    'यह बैच अब स्वीकार करने के लिए उपलब्ध नहीं है।',
  'This batch was partly updated. Refresh before trying again.':
    'यह बैच आंशिक रूप से अपडेट हुआ। फिर कोशिश करने से पहले रीफ़्रेश करें।',
  'One of these orders is no longer available.':
    'इनमें से एक ऑर्डर अब उपलब्ध नहीं है।',
  'These orders are no longer offered to you. The list will refresh in a moment.':
    'ये ऑर्डर अब आपको नहीं दिए गए हैं। सूची थोड़ी देर में रीफ़्रेश होगी।',
  'No delivery in progress': 'कोई डिलीवरी जारी नहीं',
  'Accept a delivery request to see the route, timeline and delivery actions here.':
    'रूट, टाइमलाइन और डिलीवरी क्रियाएं देखने के लिए अनुरोध स्वीकार करें।',
  Pickup: 'पिकअप',
  Drop: 'ड्रॉप',
  Distance: 'दूरी',
  Items: 'वस्तुएं',
  Payment: 'भुगतान',
  Customer: 'ग्राहक',
  'Delivery details': 'डिलीवरी विवरण',
  'View delivery details': 'डिलीवरी विवरण देखें',
  'Delivery timeline': 'डिलीवरी टाइमलाइन',
  Requested: 'अनुरोध किया',
  'Withdraw earnings': 'कमाई निकालें',
  Withdraw: 'निकालें',
  'Available to withdraw': 'निकालने के लिए उपलब्ध',
  'You can withdraw up to {amount}.': 'आप {amount} तक निकाल सकते हैं।',
  'Withdraw all': 'पूरी राशि निकालें',
  'UPI ID': 'UPI आईडी',
  'name@bank': 'name@bank',
  'This is where the money will be sent. You can change it each time.':
    'पैसा इसी UPI आईडी पर भेजा जाएगा। आप इसे हर बार बदल सकते हैं।',
  'The amount will take 24 hours to credit in your account.':
    'राशि आपके खाते में जमा होने में 24 घंटे लगेंगे।',
  'Enter a valid withdraw amount.': 'मान्य निकासी राशि दर्ज करें।',
  'Enter an amount between {min} and {max}.':
    '{min} से {max} के बीच राशि दर्ज करें।',
  'Enter a valid UPI ID, for example name@bank.':
    'मान्य UPI आईडी दर्ज करें, जैसे name@bank।',
  'Verify withdrawal': 'निकासी सत्यापित करें',
  'Withdrawal code': 'निकासी कोड',
  'We will send a {length}-digit code to your registered mobile number.':
    'हम आपके पंजीकृत मोबाइल नंबर पर {length} अंकों का कोड भेजेंगे।',
  'Confirm withdrawal': 'निकासी की पुष्टि करें',
  'Withdrawal requested': 'निकासी का अनुरोध किया गया',
  Done: 'हो गया',
  'You already have a withdrawal in progress.':
    'आपकी एक निकासी पहले से प्रक्रिया में है।',
  'Withdrawal history': 'निकासी इतिहास',
  'No withdrawal requests yet.': 'अभी कोई निकासी अनुरोध नहीं है।',
  'Withdrawals could not be loaded. Check your connection.':
    'निकासी लोड नहीं हो सकी। अपना कनेक्शन जांचें।',
  'The withdrawal request could not be saved. Check your connection and try again.':
    'निकासी अनुरोध सहेजा नहीं जा सका। कनेक्शन जांचकर फिर कोशिश करें।',
  Amount: 'राशि',
  'High priority': 'उच्च प्राथमिकता',
  'Pin your address on the map': 'मैप पर अपना पता चिह्नित करें',
  'Search your address': 'अपना पता खोजें',
  'Area, street or landmark': 'क्षेत्र, सड़क या लैंडमार्क',
  'Searching…': 'खोजा जा रहा है…',
  'Address suggestions': 'पता सुझाव',
  'Search an address, tap the map or drag the pin to mark your address.':
    'पता खोजें, मैप पर टैप करें या पिन खींचकर अपना पता चिह्नित करें।',
  'Use my location': 'मेरी जगह इस्तेमाल करें',
  'Map to pin your delivery address': 'डिलीवरी पता चिह्नित करने का मैप',
  'Your pinned address': 'आपका चिह्नित पता',
  'Looking up the address…': 'पता खोजा जा रहा है…',
  'Address filled from the map. You can edit it above.':
    'पता मैप से भर दिया गया है। आप इसे ऊपर बदल सकते हैं।',
  'Could not look up the address. Fill it in above.':
    'पता नहीं खोजा जा सका। इसे ऊपर भरें।',
  'Tap the map or drag the pin to mark your address.':
    'अपना पता चिह्नित करने के लिए मैप पर टैप करें या पिन खींचें।',
  'Location permission was not granted. Tap the map to pin your address instead.':
    'जगह की अनुमति नहीं मिली। इसके बजाय मैप पर टैप करके अपना पता चिह्नित करें।',
  'Pin your delivery address on the map.':
    'मैप पर अपना डिलीवरी पता चिह्नित करें।',
  'Payout UPI ID': 'भुगतान UPI आईडी',
  'Payout UPI': 'भुगतान UPI',
  'Earnings and withdrawals are sent to this UPI ID.':
    'कमाई और निकासी इसी UPI आईडी पर भेजी जाती है।',
  'Use a UPI ID linked to your own bank account.':
    'अपने बैंक खाते से जुड़ी UPI आईडी इस्तेमाल करें।',
  'You can change this for each withdrawal from the Earnings screen.':
    'आप कमाई स्क्रीन से हर निकासी के लिए इसे बदल सकते हैं।',
  'Earnings, withdrawals and the payment QR use this UPI.':
    'कमाई, निकासी और भुगतान QR इसी UPI का उपयोग करते हैं।',
  'Not set': 'सेट नहीं है',
  Add: 'जोड़ें',
  'Save UPI': 'UPI सहेजें',
  'You can change it any time.': 'आप इसे कभी भी बदल सकते हैं।',
  'Add a payout UPI to show the payment QR.':
    'भुगतान QR दिखाने के लिए पेआउट UPI जोड़ें।',
  'Add payout UPI': 'पेआउट UPI जोड़ें',
  'Your payout UPI could not be saved. Try again.':
    'आपकी पेआउट UPI सहेजी नहीं जा सकी। फिर कोशिश करें।',
  'KYC & payout': 'KYC और भुगतान',
  'Your payment QR': 'आपका भुगतान QR',
  'Scan to pay this UPI ID': 'इस UPI आईडी पर भुगतान के लिए स्कैन करें',
  'Amount filled: {amount}': 'राशि भरी गई: {amount}',
  'Go to map with live route': 'लाइव रूट के साथ मैप पर जाएं',
  'Opens Google Maps with live traffic and turn-by-turn directions.':
    'लाइव ट्रैफिक और टर्न-बाय-टर्न दिशाओं के साथ Google Maps खोलता है।',
  Accepted: 'स्वीकार किया',
  'Received by': 'प्राप्तकर्ता',
  'Handover note': 'हैंडओवर नोट',
  'Delivery note': 'डिलीवरी नोट',
  'Deliver to': 'यहां डिलीवर करें',
  'Delivery progress': 'डिलीवरी प्रगति',
  'Customer note': 'ग्राहक का नोट',
  "Verify buyer's code": 'खरीदार का कोड सत्यापित करें',
  'Ask the buyer to share the 4-digit code shown in their app.':
    'खरीदार से उनके ऐप में दिख रहा 4 अंकों का कोड साझा करने को कहें।',
  'The buyer can scan this to pay before showing the delivery code.':
    'खरीदार डिलीवरी कोड दिखाने से पहले भुगतान के लिए इसे स्कैन कर सकता है।',
  "Buyer's delivery code": 'खरीदार का डिलीवरी कोड',
  '4-digit code': '4 अंकों का कोड',
  'No buyer code has arrived yet. Use the demo code shown above for testing, or contact operations.':
    'खरीदार का कोड अभी नहीं आया। परीक्षण के लिए ऊपर दिखाया गया डेमो कोड इस्तेमाल करें या संचालन टीम से संपर्क करें।',
  'Complete delivery': 'डिलीवरी पूरी करें',
  'Delivery completed': 'डिलीवरी पूरी हुई',
  'What went wrong?': 'क्या गलत हुआ?',
  'This cancels the delivery and informs support.':
    'इससे डिलीवरी रद्द होगी और सहायता टीम को सूचना जाएगी।',
  'Customer is unreachable': 'ग्राहक से संपर्क नहीं हो रहा',
  'Address could not be found': 'पता नहीं मिला',
  'Order was damaged': 'ऑर्डर खराब हो गया',
  'Vehicle breakdown': 'वाहन खराब हो गया',
  'Customer refused the order': 'ग्राहक ने ऑर्डर लेने से मना किया',
  'Cancel delivery': 'डिलीवरी रद्द करें',
  'Why cancel this delivery?': 'यह डिलीवरी क्यों रद्द करें?',
  'Message customer': 'ग्राहक को संदेश भेजें',
  'In-app messages': 'ऐप में संदेश',
  'Messages with the customer': 'ग्राहक के साथ संदेश',
  'No messages yet': 'अभी कोई संदेश नहीं',
  'Send an update about the pickup, the route or the handover.':
    'पिकअप, रास्ते या हैंडओवर के बारे में जानकारी भेजें।',
  'Demo build: only your messages are shown.':
    'डेमो बिल्ड: केवल आपके संदेश दिखाई देते हैं।',
  Message: 'संदेश',
  'Type a message…': 'संदेश लिखें…',
  Send: 'भेजें',
  'Messages could not be loaded. Check your connection.':
    'संदेश लोड नहीं हो सके। अपना कनेक्शन जांचें।',
  'The message could not be sent. Try again.':
    'संदेश नहीं भेजा जा सका। फिर कोशिश करें।',
  'Sign in again to message the customer.':
    'ग्राहक को संदेश भेजने के लिए फिर साइन इन करें।',
  'I have reached the pickup': 'मैं पिकअप पहुंच गया',
  'Confirm pickup': 'पिकअप की पुष्टि करें',
  'Start the delivery': 'डिलीवरी शुरू करें',
  'I have reached the drop': 'मैं ड्रॉप पहुंच गया',
  'Enter the 4-digit code shown in the buyer app.':
    'खरीदार के ऐप में दिख रहा 4 अंकों का कोड दर्ज करें।',
  'That code does not match. Ask the buyer again and retry.':
    'कोड मेल नहीं खाता। खरीदार से दोबारा पूछें और फिर कोशिश करें।',
  'New request': 'नया अनुरोध',
  'Order accepted': 'ऑर्डर स्वीकार हुआ',
  'At pickup': 'पिकअप पर',
  'Picked up': 'पिकअप हो गया',
  'On the way': 'रास्ते में',
  'At drop': 'ड्रॉप पर',
  'Every delivery you have completed or cancelled':
    'आपकी पूरी या रद्द हर डिलीवरी',
  'Search by delivery ID or customer': 'डिलीवरी ID या ग्राहक से खोजें',
  'Search deliveries': 'डिलीवरी खोजें',
  'Filter deliveries': 'डिलीवरी फ़िल्टर करें',
  All: 'सभी',
  '{count} delivered': '{count} डिलीवर हुईं',
  '{count} cancelled': '{count} रद्द हुईं',
  'Cancelled by you': 'आपके द्वारा रद्द',
  'You declined this request.': 'आपने यह अनुरोध अस्वीकार किया।',
  'Cancelled by operations.': 'संचालन टीम द्वारा रद्द।',
  '{amount} earned': '{amount} कमाए',
  'No deliveries found': 'कोई डिलीवरी नहीं मिली',
  'Try a different search term or status filter.':
    'दूसरा खोज शब्द या स्थिति फ़िल्टर आजमाएं।',
  'Not completed': 'पूरी नहीं हुई',
  'Payouts, incentives and delivery earnings':
    'भुगतान, इंसेंटिव और डिलीवरी कमाई',
  'Earnings period': 'कमाई अवधि',
  Today: 'आज',
  Week: 'सप्ताह',
  Month: 'महीना',
  Year: 'वर्ष',
  "Today's earnings": 'आज की कमाई',
  'This week': 'इस सप्ताह',
  'This month': 'इस महीने',
  "This year's earnings": 'इस वर्ष की कमाई',
  'Earnings for {year}': '{year} की कमाई',
  '{year}, by month': '{year}, महीने के अनुसार',
  'Select year': 'वर्ष चुनें',
  'Total earnings till now': 'अब तक की कुल कमाई',
  'All time': 'अब तक',
  'Every completed delivery, every year': 'हर पूर्ण डिलीवरी, हर वर्ष',
  'Earnings by year': 'वर्ष के अनुसार कमाई',
  'View {year} earnings': '{year} की कमाई देखें',
  'This year': 'इस वर्ष',
  'Since {year}': '{year} से',
  '{count} deliveries': '{count} डिलीवरी',
  'Demo yearly total including incentives':
    'इंसेंटिव सहित डेमो वार्षिक कुल',
  'Includes {amount} of incentives': '{amount} इंसेंटिव शामिल',
  'This period': 'इस अवधि',
  'Avg. per delivery': 'प्रति डिलीवरी औसत',
  'After incentives': 'इंसेंटिव के बाद',
  'Earnings trend': 'कमाई का रुझान',
  'Today, by time of day': 'आज, समय के अनुसार',
  'Recent deliveries': 'हाल की डिलीवरी',
  Payouts: 'भुगतान',
  'Demo data for this phase. Earnings will come from live delivery and payment records after the backend integration.':
    'यह चरण डेमो डेटा है। बैकएंड जुड़ने के बाद कमाई लाइव डिलीवरी और भुगतान रिकॉर्ड से आएगी।',
  '{count} unread': '{count} अपठित',
  'You are all caught up': 'सब पढ़ लिया',
  'Mark all as read': 'सभी पढ़ी हुई करें',
  'No notifications': 'कोई सूचना नहीं',
  'Delivery requests, payment updates and account messages will appear here.':
    'डिलीवरी अनुरोध, भुगतान अपडेट और खाता संदेश यहां दिखेंगे।',
  'New grocery request nearby': 'पास में नया किराना अनुरोध',
  'FreshMart Grocery to New Town, about 5.1 km. Accept before the timer ends.':
    'फ्रेशमार्ट ग्रोसरी से न्यू टाउन, लगभग 5.1 किमी। समय खत्म होने से पहले स्वीकार करें।',
  'Weekly payout is being processed': 'साप्ताहिक भुगतान प्रक्रिया में है',
  '₹7,480 for the week of 27 Oct is expected in your bank account on 05 Nov.':
    '27 अक्टूबर के सप्ताह का ₹7,480 05 नवंबर को आपके बैंक खाते में आना चाहिए।',
  'Complete your onboarding': 'अपनी ऑनबोर्डिंग पूरी करें',
  'Add your address, KYC documents and bank details to get approved for deliveries.':
    'डिलीवरी के लिए स्वीकृति पाने हेतु पता, KYC दस्तावेज और बैंक विवरण जोड़ें।',
  'Delivery #DEL7842 completed': 'डिलीवरी #DEL7842 पूरी हुई',
  '₹72 was added to today’s earnings. Thanks for delivering on time.':
    'आज की कमाई में ₹72 जोड़े गए। समय पर डिलीवरी के लिए धन्यवाद।',
  'Restaurant request missed': 'रेस्टोरेंट अनुरोध छूट गया',
  'You did not respond to a request from Spice Villa in time.':
    'आपने स्पाइस विला के अनुरोध का समय पर जवाब नहीं दिया।',
  'Help & support': 'सहायता और समर्थन',
  'FAQs and support tickets': 'सामान्य प्रश्न और सहायता टिकट',
  'Frequently asked': 'अक्सर पूछे जाने वाले',
  'When do I receive my weekly payout?': 'मेरा साप्ताहिक भुगतान कब आता है?',
  'Payouts are processed every Monday for the previous Monday to Sunday period. It can take up to two working days for the amount to reach your bank account.':
    'पिछले सोमवार से रविवार की अवधि का भुगतान हर सोमवार को प्रोसेस होता है। राशि बैंक खाते में आने में दो कार्यदिवस तक लग सकते हैं।',
  'Why can I not go online?': 'मैं ऑनलाइन क्यों नहीं जा सकता?',
  'Going online needs an approved account. Finish your onboarding, KYC and bank details, and wait for the verification team to approve your profile.':
    'ऑनलाइन जाने के लिए खाता स्वीकृत होना चाहिए। ऑनबोर्डिंग, KYC और बैंक विवरण पूरा करें और सत्यापन टीम की स्वीकृति का इंतजार करें।',
  'What should I do if a customer is unreachable?':
    'ग्राहक से संपर्क न हो तो क्या करें?',
  'Call the customer twice and wait at the address for five minutes. Then use Report an issue on the active delivery screen so the support team can help.':
    'ग्राहक को दो बार कॉल करें और पते पर पांच मिनट रुकें। फिर सक्रिय डिलीवरी स्क्रीन पर समस्या बताएं ताकि सहायता टीम मदद कर सके।',
  'How is my delivery earnings calculated?': 'डिलीवरी कमाई कैसे तय होती है?',
  'Earnings combine a base fee, distance pay and any active incentive. The amount offered is shown before you accept a request.':
    'कमाई में आधार शुल्क, दूरी भुगतान और सक्रिय इंसेंटिव शामिल होते हैं। अनुरोध स्वीकारने से पहले राशि दिखाई जाती है।',
  'Can I update my documents later?': 'क्या मैं दस्तावेज बाद में बदल सकता हूं?',
  'Yes. Uploaded documents can be replaced from your profile when they are near expiry or if the review team asks for a clearer copy.':
    'हां। समाप्ति के करीब होने या समीक्षा टीम के कहने पर प्रोफ़ाइल से दस्तावेज बदले जा सकते हैं।',
  'Raise a ticket': 'टिकट बनाएं',
  'Our team replies within one working day.':
    'हमारी टीम एक कार्यदिवस में जवाब देती है।',
  Subject: 'विषय',
  'Short summary of the issue': 'समस्या का संक्षिप्त सारांश',
  'Describe the issue': 'समस्या बताएं',
  'What happened, and when?': 'क्या हुआ और कब?',
  'Add a short subject for your issue.': 'समस्या के लिए छोटा विषय जोड़ें।',
  'Describe the issue in a little more detail.':
    'समस्या थोड़ा विस्तार से बताएं।',
  'Ticket created. You can track its status below.':
    'टिकट बन गया। नीचे इसकी स्थिति देखें।',
  'Submit ticket': 'टिकट जमा करें',
  'Your tickets': 'आपके टिकट',
  'You have not raised any tickets yet.': 'आपने अभी कोई टिकट नहीं बनाया।',
  'Emergency support: 1800 123 4567 (24×7)':
    'आपातकालीन सहायता: 1800 123 4567 (24×7)',
  'Partner account and settings': 'पार्टनर खाता और सेटिंग्स',
  'Partner ID · {id}': 'पार्टनर ID · {id}',
  '{rating} rating': '{rating} रेटिंग',
  'address not added': 'पता नहीं जोड़ा गया',
  Vehicle: 'वाहन',
  'Walking delivery': 'पैदल डिलीवरी',
  'Model not added': 'मॉडल नहीं जोड़ा गया',
  'No vehicle, licence or registration needed':
    'वाहन, लाइसेंस या पंजीकरण की जरूरत नहीं',
  'No licence or registration needed':
    'लाइसेंस या पंजीकरण की जरूरत नहीं',
  'Registration number not added': 'पंजीकरण संख्या नहीं जोड़ी गई',
  Documents: 'दस्तावेज',
  'Aadhaar card': 'आधार कार्ड',
  'PAN card': 'PAN कार्ड',
  'Driving licence': 'ड्राइविंग लाइसेंस',
  'Vehicle RC': 'वाहन RC',
  Application: 'आवेदन',
  'Application status': 'आवेदन स्थिति',
  'Track verification progress': 'सत्यापन प्रगति देखें',
  Preferences: 'प्राथमिकताएं',
  'App language': 'ऐप की भाषा',
  'Request alerts': 'अनुरोध अलर्ट',
  'Notify me about new delivery requests':
    'नए डिलीवरी अनुरोध की सूचना दें',
  'Continue partner setup': 'पार्टनर सेटअप जारी रखें',
  'View partner details': 'पार्टनर विवरण देखें',
  'Sign out': 'साइन आउट',
  'Fafo Delivery Partner App · Prototype build':
    'फाफो डिलीवरी पार्टनर ऐप · प्रोटोटाइप बिल्ड',
  'On foot': 'पैदल',
  Bike: 'बाइक',
  Scooter: 'स्कूटर',
  Bicycle: 'साइकिल',
  'Partner verification': 'पार्टनर सत्यापन',
  'Current status': 'वर्तमान स्थिति',
  'Last update': 'अंतिम अपडेट',
  'Not yet': 'अभी नहीं',
  Progress: 'प्रगति',
  'Application started': 'आवेदन शुरू हुआ',
  'Details and documents received': 'विवरण और दस्तावेज मिले',
  'Verification team checks your documents':
    'सत्यापन टीम आपके दस्तावेज जांचती है',
  Decision: 'निर्णय',
  'Account ready for deliveries': 'डिलीवरी के लिए खाता तैयार',
  'Application not approved': 'आवेदन स्वीकृत नहीं हुआ',
  'Approval or rejection': 'स्वीकृति या अस्वीकृति',
  'Contact support to understand what needs to change before you apply again.':
    'फिर आवेदन करने से पहले क्या बदलना है, यह जानने के लिए सहायता से संपर्क करें।',
  'Contact support': 'सहायता से संपर्क करें',
  'Preview another status (demo)': 'दूसरी स्थिति देखें (डेमो)',
  'No verification service is connected in this prototype. Use these to preview each stage.':
    'इस प्रोटोटाइप में सत्यापन सेवा नहीं जुड़ी है। इनसे हर चरण देखें।',
  'Status is demo data until the verification service is connected.':
    'सत्यापन सेवा जुड़ने तक स्थिति डेमो डेटा है।',
  'Partner Onboarding': 'पार्टनर ऑनबोर्डिंग',
  Yes: 'हाँ',
  No: 'नहीं',
  'Were you referred by a seller?': 'क्या आपको किसी विक्रेता ने रेफर किया?',
  'Seller shop name': 'विक्रेता की दुकान का नाम',
  'Enter the shop name': 'दुकान का नाम दर्ज करें',
  'Shop is not existed': 'दुकान मौजूद नहीं है',
  'Checking shop…': 'दुकान जांची जा रही है…',
  'Shop verified': 'दुकान सत्यापित',
  'Could not verify the shop right now. Check the connection and retry.':
    'अभी दुकान सत्यापित नहीं हो सकी। कनेक्शन जांचें और फिर कोशिश करें।',
  'Shop verification is not configured yet. Try again later.':
    'दुकान सत्यापन अभी कॉन्फ़िगर नहीं है। बाद में कोशिश करें।',
  'Retry verification': 'सत्यापन दोबारा करें',
  'Verify shop': 'दुकान सत्यापित करें',
  'Your seller referral is saved locally and will sync after the next backend update.':
    'आपका विक्रेता रेफरल इस डिवाइस पर सहेजा गया है और अगले बैकएंड अपडेट के बाद सिंक होगा।',
  'Verify the referred shop before continuing.':
    'आगे बढ़ने से पहले रेफर की गई दुकान सत्यापित करें।',
  '{percent}% complete': '{percent}% पूर्ण',
  'Step {step} of {total}': 'चरण {step} / {total}',
  Personal: 'व्यक्तिगत',
  KYC: 'KYC',
  Training: 'प्रशिक्षण',
  Review: 'समीक्षा',
  'Personal Details': 'व्यक्तिगत विवरण',
  'Tell us about yourself': 'अपने बारे में बताएं',
  'Profile photo': 'प्रोफ़ाइल फोटो',
  'Tap the photo to change it · max 2 MB':
    'बदलने के लिए फोटो दबाएं · अधिकतम 2 MB',
  'Clear front-facing photo, JPG or PNG · max 2 MB':
    'स्पष्ट सामने की फोटो, JPG या PNG · अधिकतम 2 MB',
  'Full name': 'पूरा नाम',
  'Name as on documents': 'दस्तावेजों के अनुसार नाम',
  'Your verified number cannot be changed here.':
    'सत्यापित नंबर यहां नहीं बदला जा सकता।',
  Email: 'ईमेल',
  'Date of birth': 'जन्म तिथि',
  City: 'शहर',
  Address: 'पता',
  'House, street, area': 'मकान, गली, क्षेत्र',
  'PIN code': 'PIN कोड',
  'Preferred delivery location': 'पसंदीदा डिलीवरी स्थान',
  'Pin the area you want to start deliveries from.':
    'जिस क्षेत्र से डिलीवरी शुरू करना चाहते हैं उसे पिन करें।',
  'KYC Verification': 'KYC सत्यापन',
  'Each file must be JPG or PDF and within 2 MB':
    'हर फाइल JPG या PDF और 2 MB के भीतर हो',
  'Front and back, JPG or PDF · max 2 MB':
    'आगे और पीछे, JPG या PDF · अधिकतम 2 MB',
  'Clear photo of the card · max 2 MB':
    'कार्ड की स्पष्ट फोटो · अधिकतम 2 MB',
  'Needed for motorised vehicles · max 2 MB':
    'मोटर वाहनों के लिए जरूरी · अधिकतम 2 MB',
  'Registration certificate · max 2 MB': 'पंजीकरण प्रमाणपत्र · अधिकतम 2 MB',
  'Verification status': 'सत्यापन स्थिति',
  'Documents are checked after you submit, usually within one working day.':
    'जमा करने के बाद दस्तावेज जांचे जाते हैं, आमतौर पर एक कार्यदिवस में।',
  'Bank account details': 'बैंक खाता विवरण',
  'Account holder name': 'खाताधारक का नाम',
  'Account number': 'खाता संख्या',
  'IFSC code': 'IFSC कोड',
  'Find this on your cheque book or bank app.':
    'चेक बुक या बैंक ऐप पर देखें।',
  'Vehicle Details': 'वाहन विवरण',
  'Provide your vehicle and licence information':
    'अपने वाहन और लाइसेंस की जानकारी दें',
  'Vehicle type': 'वाहन प्रकार',
  'Registration number': 'पंजीकरण संख्या',
  'Enter the number printed on the number plate.':
    'नंबर प्लेट पर छपी संख्या डालें।',
  'Walking deliveries do not need a licence or registration.':
    'पैदल डिलीवरी के लिए लाइसेंस या पंजीकरण नहीं चाहिए।',
  'Bicycles do not need a licence or registration number.':
    'साइकिल के लिए लाइसेंस या पंजीकरण संख्या नहीं चाहिए।',
  'Vehicle model': 'वाहन मॉडल',
  'Vehicle colour': 'वाहन का रंग',
  'Update your email, address and vehicle':
    'अपना ईमेल, पता और वाहन अपडेट करें',
  'Contact details': 'संपर्क विवरण',
  'Used for delivery updates and account notices.':
    'डिलीवरी अपडेट और खाता सूचनाओं के लिए उपयोग किया जाता है।',
  'Your verified mobile number and name cannot be changed here. Contact support to correct verified KYC details.':
    'आपका सत्यापित मोबाइल नंबर और नाम यहां नहीं बदला जा सकता। सत्यापित KYC विवरण सुधारने के लिए सहायता से संपर्क करें।',
  'Vehicle details': 'वाहन विवरण',
  'Keep this up to date so dispatch assigns suitable jobs.':
    'इसे अपडेट रखें ताकि डिस्पैच उपयुक्त काम सौंप सके।',
  'Driving licence (verified): {number}':
    'ड्राइविंग लाइसेंस (सत्यापित): {number}',
  'Your driving licence is missing. Contact support before switching to a bike or scooter.':
    'आपका ड्राइविंग लाइसेंस मौजूद नहीं है। बाइक या स्कूटर चुनने से पहले सहायता से संपर्क करें।',
  'Your driving licence is missing or invalid. Contact support before switching to a bike or scooter.':
    'आपका ड्राइविंग लाइसेंस मौजूद नहीं है या अमान्य है। बाइक या स्कूटर चुनने से पहले सहायता से संपर्क करें।',
  'Save changes': 'बदलाव सहेजें',
  'Could not save your details. Check your connection and try again.':
    'आपका विवरण सहेजा नहीं जा सका। कनेक्शन जांचें और फिर कोशिश करें।',
  'Training & Onboarding': 'प्रशिक्षण और ऑनबोर्डिंग',
  'Complete every module before your account is approved':
    'खाता स्वीकृत होने से पहले हर मॉड्यूल पूरा करें',
  'Review & Submit': 'समीक्षा और जमा करें',
  'Check your details before sending them for verification':
    'सत्यापन के लिए भेजने से पहले विवरण जांचें',
  'KYC & bank': 'KYC और बैंक',
  'Profile photo added': 'प्रोफ़ाइल फोटो जोड़ी गई',
  'Profile photo not added (optional)': 'प्रोफ़ाइल फोटो नहीं जोड़ी गई (वैकल्पिक)',
  '(optional)': 'वैकल्पिक',
  'Profile photo missing': 'प्रोफ़ाइल फोटो नहीं है',
  uploaded: 'अपलोड किया गया',
  missing: 'नहीं है',
  'Walking delivery partner': 'पैदल डिलीवरी पार्टनर',
  'On foot · no vehicle, licence or registration needed':
    'पैदल · वाहन, लाइसेंस या पंजीकरण की जरूरत नहीं',
  '{completed} of {total} modules complete':
    '{total} में से {completed} मॉड्यूल पूरे',
  'By submitting, you confirm these details are correct. The review team may contact you for clearer documents.':
    'जमा करके आप पुष्टि करते हैं कि विवरण सही हैं। समीक्षा टीम स्पष्ट दस्तावेजों के लिए संपर्क कर सकती है।',
  'Submit application': 'आवेदन जमा करें',
  'Go back': 'वापस जाएं',
  'Partner setup': 'पार्टनर सेटअप',
  'Track application status': 'आवेदन स्थिति देखें',
  'Submitted on {date}.': '{date} को जमा किया गया।',
  'Upload a profile photo to continue.': 'जारी रखने के लिए प्रोफ़ाइल फोटो अपलोड करें।',
  'Enter your full name as it appears on your documents.':
    'अपना पूरा नाम दस्तावेजों के अनुसार डालें।',
  'Enter a valid email address.': 'मान्य ईमेल पता डालें।',
  'Enter your date of birth.': 'अपनी जन्म तिथि डालें।',
  'Enter a valid date of birth.': 'मान्य जन्म तिथि डालें।',
  'Date of birth cannot be in the future.': 'जन्म तिथि भविष्य की नहीं हो सकती।',
  'You must be at least 18 years old to deliver with Fafo.':
    'फाफो के साथ डिलीवरी के लिए आपकी उम्र कम से कम 18 वर्ष होनी चाहिए।',
  'Enter your city.': 'अपना शहर डालें।',
  'Enter your current address.': 'अपना वर्तमान पता डालें।',
  'Enter a 6-digit PIN code.': '6 अंकों का PIN कोड डालें।',
  "Enter the account holder's name.": 'खाताधारक का नाम डालें।',
  'Enter a valid bank account number.': 'मान्य बैंक खाता संख्या डालें।',
  'Enter a valid IFSC code, for example HDFC0001234.':
    'मान्य IFSC कोड डालें, जैसे HDFC0001234।',
  'Enter your vehicle model.': 'अपने वाहन का मॉडल डालें।',
  'Enter a valid registration number, for example WB02AB1234.':
    'मान्य पंजीकरण संख्या डालें, जैसे WB02AB1234।',
  'Complete every training topic to continue.':
    'जारी रखने के लिए हर प्रशिक्षण विषय पूरा करें।',
  'Choose a JPG or PNG image.': 'JPG या PNG छवि चुनें।',
  'Choose an image smaller than 2 MB.': '2 MB से छोटी छवि चुनें।',
  'Could not read that image. Try another file.':
    'वह छवि पढ़ी नहीं जा सकी। दूसरी फाइल आजमाएं।',
  'File is larger than 2 MB. Choose a smaller file.':
    'फाइल 2 MB से बड़ी है। छोटी फाइल चुनें।',
  'Welcome to PicDrop + HopNgo': 'पिकड्रॉप + हॉपएनगो में स्वागत',
  'How to Accept Delivery Orders': 'डिलीवरी ऑर्डर कैसे स्वीकार करें',
  'Pickup & Delivery Process': 'पिकअप और डिलीवरी प्रक्रिया',
  'Customer Interaction Guidelines': 'ग्राहक बातचीत दिशानिर्देश',
  'Delivery Safety & Best Practices': 'डिलीवरी सुरक्षा और सर्वोत्तम प्रथाएं',
  'Training progress': 'प्रशिक्षण प्रगति',
  '{completed} of {total} completed': '{completed} में से {total} पूरे',
  'Watch each short module; it marks complete when the video ends.':
    'हर छोटा मॉड्यूल देखें; वीडियो खत्म होने पर वह अपने आप पूरा हो जाता है।',
  'Tap to watch': 'देखने के लिए टैप करें',
  'Choose your language': 'अपनी भाषा चुनें',
  'You can change this later in Profile.':
    'आप इसे बाद में प्रोफ़ाइल में बदल सकते हैं।',
  'Preferred language': 'पसंदीदा भाषा',
  'Play module video': 'मॉड्यूल वीडियो चलाएँ',
  'Tap to open this range': 'यह रेंज खोलने के लिए टैप करें',
  'Loading video…': 'वीडियो लोड हो रहा है…',
  'Video could not be loaded': 'वीडियो लोड नहीं हो सका',
  'Close the player and try again.': 'प्लेयर बंद करके फिर कोशिश करें।',
  'Close': 'बंद करें',
  'Partner app': 'पार्टनर ऐप',
  'Deliver on your terms.': 'अपनी शर्तों पर डिलीवर करें।',
  'Enter mobile number': 'मोबाइल नंबर दर्ज करें',
  'Key points': 'मुख्य बातें',
  'Mark as complete': 'पूरा हुआ चिह्नित करें',
  'Mark as not complete': 'पूरा नहीं चिह्नित करें',
  'How the partner app fits into your working day.':
    'पार्टनर ऐप आपके कार्यदिन में कैसे फिट होता है।',
  'Go online only when you are ready to take requests.':
    'अनुरोध लेने के लिए तैयार होने पर ही ऑनलाइन जाएं।',
  'Each request shows the pickup, drop, distance and your earnings.':
    'हर अनुरोध में पिकअप, ड्रॉप, दूरी और आपकी कमाई दिखती है।',
  'Your application, earnings and history stay in this app.':
    'आपका आवेदन, कमाई और इतिहास इसी ऐप में रहता है।',
  'What to check before you accept a request.':
    'अनुरोध स्वीकार करने से पहले क्या जांचें।',
  'Check the pickup distance, drop location and offer time limit.':
    'पिकअप की दूरी, ड्रॉप का स्थान और ऑफर की समय सीमा देखें।',
  'Accept only when you can reach the pickup on time.':
    'तभी स्वीकार करें जब आप समय पर पिकअप पहुंच सकें।',
  'Decline with a reason when the job does not suit you.':
    'जब काम आपके अनुकूल न हो तो कारण के साथ अस्वीकार करें।',
  'The six steps from pickup to handover.':
    'पिकअप से हैंडओवर तक के छह चरण।',
  'Mark your arrival at the pickup and confirm the item count.':
    'पिकअप पर पहुंचने पर आगमन दर्ज करें और वस्तुओं की संख्या पुष्टि करें।',
  'Update every stage so the customer can follow the progress.':
    'हर चरण अपडेट करें ताकि ग्राहक प्रगति देख सके।',
  'Close the delivery with the customer code at the drop.':
    'ड्रॉप पर ग्राहक कोड से डिलीवरी पूरी करें।',
  'Simple habits that keep customers informed and calm.':
    'आसान आदतें जो ग्राहक को जानकारी और भरोसा देती हैं।',
  "Use the app's contact action instead of sharing your number.":
    'अपना नंबर साझा करने के बजाय ऐप के संपर्क विकल्प का उपयोग करें।',
  'Keep the package sealed and handle it carefully.':
    'पैकेज सील रखें और संभलकर संभालें।',
  'Stay polite, and contact support instead of arguing.':
    'विनम्र रहें और बहस करने के बजाय सहायता से संपर्क करें।',
  'Ride safe and protect the order in every weather.':
    'हर मौसम में सुरक्षित चलें और ऑर्डर की रक्षा करें।',
  'Wear a helmet and follow traffic rules at all times.':
    'हमेशा हेलमेट पहनें और ट्रैफिक नियमों का पालन करें।',
  'Keep cash collections separate from your own money.':
    'नकद वसूली को अपने पैसों से अलग रखें।',
  'Report accidents or unsafe situations through Support.':
    'दुर्घटना या असुरक्षित स्थिति की सूचना सहायता के जरिए दें।',
  '{count} items': '{count} वस्तुएं',
  '{count} min': '{count} मिनट',
  '{count} km': '{count} किमी',
  'Page not found': 'पेज नहीं मिला',
  'The link may be broken or the page may have moved':
    'लिंक टूटा हो सकता है या पेज हट गया हो',
  'Nothing here': 'यहां कुछ नहीं',
  'The page you are looking for does not exist or may have moved.':
    'आप जो पेज खोज रहे हैं वह मौजूद नहीं है या हट गया है।',
  'Cash on delivery': 'कैश ऑन डिलीवरी',
  Unread: 'अपठित',
  Resolved: 'हल हो गया',
  '2 min': '2 मिनट',
  '3 min': '3 मिनट',
  '4 min': '4 मिनट',
  '{count}s': '{count} सेकंड',
  'Profile photo preview': 'प्रोफ़ाइल फोटो पूर्वावलोकन',
  'Upload profile photo': 'प्रोफ़ाइल फोटो अपलोड करें',
  'Upload {document}': '{document} अपलोड करें',
  'Map showing {pickup} to {destination}':
    '{pickup} से {destination} तक का नक्शा',
  OpenStreetMap: 'OpenStreetMap',
  'Name as on the bank account': 'बैंक खाते के अनुसार नाम',
  'Week of {date}': '{date} का सप्ताह',
  'Expected {date}': '{date} अपेक्षित',
  '9 AM': 'सुबह 9',
  '11 AM': 'सुबह 11',
  '1 PM': 'दोपहर 1',
  '3 PM': 'दोपहर 3',
  '5 PM': 'शाम 5',
  '7 PM': 'शाम 7',
  Primary: 'मुख्य',
  'Fafo Delivery Partner': 'फाफो डिलीवरी पार्टनर',
  'Planned in this module': 'इस मॉड्यूल में प्रस्तावित',
  '{label} digit {number}': '{label} अंक {number}',
  'Customer unreachable at the delivery address.':
    'डिलीवरी पते पर ग्राहक से संपर्क नहीं हो सका।',
  'Aadhaar number': 'आधार नंबर',
  '12-digit number on your Aadhaar card':
    'आधार कार्ड पर लिखा 12 अंकों का नंबर',
  'Enter a valid 12-digit Aadhaar number.':
    'मान्य 12 अंकों का आधार नंबर दर्ज करें।',
  'JPG / PDF': 'JPG / PDF',
  Change: 'बदलें',
  'PAN number': 'PAN नंबर',
  '10-character PAN, e.g. ABCDE1234F':
    '10 अक्षरों का PAN, जैसे ABCDE1234F',
  'Optional · front and back, JPG or PDF · max 2 MB':
    'वैकल्पिक · आगे और पीछे, JPG या PDF · अधिकतम 2 MB',
  'Optional · clear photo of the card · max 2 MB':
    'वैकल्पिक · कार्ड की स्पष्ट फोटो · अधिकतम 2 MB',
  'Optional · needed for motorised vehicles · max 2 MB':
    'वैकल्पिक · मोटर वाहनों के लिए आवश्यक · अधिकतम 2 MB',
  'Optional · registration certificate · max 2 MB':
    'वैकल्पिक · पंजीकरण प्रमाणपत्र · अधिकतम 2 MB',
  'Enter a valid 10-character PAN number.':
    'मान्य 10 अक्षरों का PAN नंबर दर्ज करें।',
  'Licence number': 'लाइसेंस नंबर',
  'Licence number as printed on the card': 'लाइसेंस कार्ड पर लिखा नंबर',
  'Enter a valid driving licence number.':
    'मान्य ड्राइविंग लाइसेंस नंबर दर्ज करें।',
  'Upload your driving licence to continue.':
    'जारी रखने के लिए ड्राइविंग लाइसेंस अपलोड करें।',
  'Required for bike or scooter · can also be entered on the vehicle step.':
    'बाइक या स्कूटर के लिए आवश्यक · वाहन चरण में भी दर्ज किया जा सकता है।',
  'Registration number printed on the RC': 'RC पर लिखा रजिस्ट्रेशन नंबर',
  'Upload your vehicle RC to continue.':
    'जारी रखने के लिए वाहन RC अपलोड करें।',
  'Bank passbook': 'बैंक पासबुक',
  'Passbook or cancelled cheque · JPG or PDF · max 2 MB':
    'पासबुक या कैंसिल चेक · JPG या PDF · अधिकतम 2 MB',
  'Could not send the code. Try again.':
    'कोड नहीं भेजा जा सका। फिर कोशिश करें।',
  'Enter a valid mobile number.': 'मान्य मोबाइल नंबर दर्ज करें।',
  'Too many attempts. Wait a few minutes and try again.':
    'बहुत ज्यादा कोशिशें। कुछ मिनट रुकें और फिर कोशिश करें।',
  'SMS quota exceeded. Try again later.':
    'SMS कोटा पूरा हो गया। बाद में कोशिश करें।',
  'The verification check failed. Refresh the page and try again.':
    'सत्यापन जांच विफल रही। पेज रीफ्रेश करें और फिर कोशिश करें।',
  'This domain is not authorized in Firebase.':
    'यह डोमेन Firebase में अधिकृत नहीं है।',
  'Phone sign-in is not enabled in Firebase.':
    'Firebase में फोन साइन-इन चालू नहीं है।',
  'Network error. Check your connection and try again.':
    'नेटवर्क त्रुटि। कनेक्शन जांचें और फिर कोशिश करें।',
  'No verification is in progress. Send a new code.':
    'कोई सत्यापन जारी नहीं है। नया कोड भेजें।',
  'Could not verify the code. Try again.':
    'कोड सत्यापित नहीं हो सका। फिर कोशिश करें।',
  'Submitting…': 'जमा किया जा रहा है…',
  Loading: 'लोड हो रहा है',
  'Could not submit your application. Check your connection and try again.':
    'आपका आवेदन जमा नहीं हो सका। कनेक्शन जांचें और फिर कोशिश करें।',
  'Firebase is not connected. Reconnect from the banner, then submit again.':
    'Firebase कनेक्ट नहीं है। बैनर से दोबारा कनेक्ट करें, फिर आवेदन जमा करें।',
  'Firestore blocked the submission. Deploy the Firestore rules, then try again.':
    'Firestore ने आवेदन रोक दिया। Firestore नियम डिप्लॉय करें, फिर कोशिश करें।',
  'Storage blocked the upload. Deploy the Storage rules, then try again.':
    'Storage ने अपलोड रोक दिया। Storage नियम डिप्लॉय करें, फिर कोशिश करें।',
  'Firebase Storage is not set up. Create the default Storage bucket (Firebase requires the Blaze plan), then try again.':
    'Firebase Storage सेट नहीं है। डिफ़ॉल्ट Storage बकेट बनाएं (Firebase के लिए Blaze प्लान आवश्यक है), फिर कोशिश करें।',
  'Firebase is unreachable. Check your connection and try again.':
    'Firebase उपलब्ध नहीं है। कनेक्शन जांचें और फिर कोशिश करें।',
  'The Storage upload timed out. Check your connection and that Firebase Storage is enabled, then try again.':
    'Storage अपलोड का समय समाप्त हो गया। कनेक्शन जांचें और सुनिश्चित करें कि Firebase Storage चालू है, फिर कोशिश करें।',
  'You can submit with document numbers only; selected files will not be uploaded.':
    'आप केवल दस्तावेज़ संख्याओं के साथ जमा कर सकते हैं; चुनी गई फ़ाइलें अपलोड नहीं की जाएंगी।',
  'Submit without documents': 'दस्तावेज़ों के बिना जमा करें',
  'Firebase is not connected': 'Firebase कनेक्ट नहीं है',
  'Unsupported Firebase project': 'असमर्थित Firebase प्रोजेक्ट',
  'This session is stored only on this device. Enable Authentication and the Email/Password provider in the Firebase console, then retry.':
    'यह सत्र केवल इस डिवाइस पर सहेजा गया है। Firebase कंसोल में Authentication और Email/Password प्रोवाइडर चालू करें, फिर दोबारा कोशिश करें।',
  'Retry connection': 'कनेक्शन दोबारा जोड़ें',
  'Retrying…': 'दोबारा कोशिश हो रही है…',
  'Error: {code}': 'त्रुटि: {code}',
  'Live updates unavailable': 'लाइव अपडेट उपलब्ध नहीं हैं',
  'Retry sync': 'सिंक दोबारा करें',
  'Live Administrator updates are unavailable. Check your connection and retry.':
    'एडमिनिस्ट्रेटर के लाइव अपडेट उपलब्ध नहीं हैं। कनेक्शन जांचें और फिर कोशिश करें।',
  'This delivery could not be synced to the Administrator console. Retry when you are back online.':
    'यह डिलीवरी एडमिनिस्ट्रेटर कंसोल से सिंक नहीं हो सकी। ऑनलाइन होने पर फिर कोशिश करें।',
  'This application has already been reviewed. Contact support to change it.':
    'इस आवेदन की समीक्षा हो चुकी है। बदलाव के लिए सहायता से संपर्क करें।',
  'Reviewed by {name}': '{name} द्वारा समीक्षित',
  Administrator: 'एडमिनिस्ट्रेटर',
  'Checking for new requests…': 'नए अनुरोधों के लिए जांच हो रही है…',
  'Navigate to pickup': 'पिकअप तक नेविगेट करें',
  'Navigate to drop': 'ड्रॉप तक नेविगेट करें',
  'Centre on my location': 'मेरी जगह पर सेंटर करें',
  You: 'आप',
  'Your current location': 'आपकी मौजूदा जगह',
  'Current location': 'वर्तमान स्थान',
  'Live map, route and your last shared position':
    'लाइव मैप, रूट और आपकी अंतिम साझा की गई जगह',
  'Pickup: {name}': 'पिकअप: {name}',
  'Drop: {name}': 'ड्रॉप: {name}',
  'Sharing your live location': 'आपकी लाइव जगह साझा हो रही है',
  'Finding your location…': 'आपकी जगह पता लगाई जा रही है…',
  'Location sharing off': 'जगह साझा करना बंद है',
  'Location paused while the app is in the background':
    'ऐप बैकग्राउंड में होने पर जगह साझा करना रुक गया है',
  'Location permission denied — your position is not shared':
    'जगह की अनुमति नहीं मिली — आपकी जगह साझा नहीं हो रही',
  'Your location is temporarily unavailable':
    'आपकी जगह अभी उपलब्ध नहीं है',
  'This device cannot share its location':
    'यह डिवाइस अपनी जगह साझा नहीं कर सकता',
  'Finding your location is taking longer than usual':
    'आपकी जगह पता लगाने में आम से ज़्यादा समय लग रहा है',
  'Route line unavailable right now. Markers still show the locations.':
    'रूट लाइन अभी उपलब्ध नहीं है। मार्कर जगहें अब भी दिखा रहे हैं।',
  'Pickup to drop': 'पिकअप से ड्रॉप',
  'You to pickup': 'आप से पिकअप',
  'You to drop': 'आप से ड्रॉप',
  'Location unavailable for this delivery. Check back after dispatch updates the addresses.':
    'इस डिलीवरी की जगह उपलब्ध नहीं है। डिस्पैच के पते अपडेट करने के बाद दोबारा देखें।',
  'Finish your active delivery before accepting another request.':
    'दूसरा अनुरोध स्वीकार करने से पहले अपनी चालू डिलीवरी पूरी करें।',
  'This request is no longer in the list. Refresh to see the latest requests.':
    'यह अनुरोध अब सूची में नहीं है। ताज़ा अनुरोध देखने के लिए रिफ्रेश करें।',
  'The delivery status could not be updated. Check your connection and try again.':
    'डिलीवरी की स्थिति अपडेट नहीं हो सकी। कनेक्शन जांचें और फिर कोशिश करें।',
  'The delivery could not be cancelled. Check your connection and try again.':
    'डिलीवरी रद्द नहीं हो सकी। कनेक्शन जांचें और फिर कोशिश करें।',
  'Your location could not be shared with operations. It will retry automatically.':
    'आपकी जगह ऑपरेशंस के साथ साझा नहीं हो सकी। यह अपने आप दोबारा कोशिश करेगा।',
  New: 'नया',
  'No earnings recorded yet': 'अभी कोई कमाई दर्ज नहीं हुई है',
  'Completed deliveries will add their earnings here once payout recording is connected.':
    'पेआउट रिकॉर्डिंग जुड़ने के बाद पूर्ण डिलीवरी की कमाई यहां दिखेगी।',
  'No buyer code has arrived for this delivery. Contact operations to verify the drop and complete it.':
    'इस डिलीवरी के लिए खरीदार का कोड नहीं आया। ड्रॉप सत्यापित करने और पूरा करने के लिए ऑपरेशंस से संपर्क करें।',
  'New delivery request {id}': 'नया डिलीवरी अनुरोध {id}',
  '{category} · {pickup} to {drop}. Accept before it expires.':
    '{category} · {pickup} से {drop}। समाप्त होने से पहले स्वीकार करें।',
  'Delivery {id} was cancelled': 'डिलीवरी {id} रद्द कर दी गई',
  '{reason}': '{reason}',
  'The offer for {id} is no longer available':
    '{id} के लिए ऑफर अब उपलब्ध नहीं है',
  'Your account was approved': 'आपका खाता स्वीकृत हो गया',
  'You can now go online and receive delivery requests.':
    'अब आप ऑनलाइन जा सकते हैं और डिलीवरी अनुरोध प्राप्त कर सकते हैं।',
  'Your account was suspended': 'आपका खाता निलंबित कर दिया गया',
  '{reason} Check the Profile page for details.':
    '{reason} विवरण के लिए प्रोफ़ाइल पेज देखें।',
  'This request expired or was assigned to another partner.':
    'यह अनुरोध समाप्त हो गया या दूसरे पार्टनर को दे दिया गया।',
  'On a delivery': 'डिलीवरी पर हैं',
  'Updated {time}': '{time} पर अपडेट हुआ',
  'Your last location may be stale': 'आपका पिछला स्थान पुराना हो सकता है',
  'Last shared {time} · position may be outdated':
    'अंतिम बार {time} पर साझा किया गया · स्थान पुराना हो सकता है',
  'Your KYC was approved': 'आपका KYC स्वीकृत हो गया',
  'Your documents passed verification. You can now go online and receive delivery requests.':
    'आपके दस्तावेज़ सत्यापित हो गए। अब आप ऑनलाइन जा सकते हैं और डिलीवरी अनुरोध प्राप्त कर सकते हैं।',
  'Your documents passed verification.': 'आपके दस्तावेज़ सत्यापित हो गए।',
  'Your support ticket was resolved': 'आपका सहायता टिकट हल हो गया',
  'Ticket {id} is resolved. Open Support to review it.':
    'टिकट {id} हल हो गया है। समीक्षा के लिए सहायता खोलें।',
  'Payment approved': 'भुगतान स्वीकृत',
  'Payment request rejected': 'भुगतान अनुरोध अस्वीकृत',
  '{amount} was sent to {upi}. Check Earnings for the status.':
    '{amount} {upi} पर भेजा गया। स्थिति के लिए कमाई देखें।',
  'Request {id} was rejected. Open Earnings for details.':
    'अनुरोध {id} अस्वीकृत हुआ। विवरण के लिए कमाई खोलें।',
}

const bengali: Record<string, string> = {
  Home: 'হোম',
  Orders: 'অর্ডার',
  History: 'ইতিহাস',
  Earnings: 'আয়',
  Profile: 'প্রোফাইল',
  Continue: 'চালিয়ে যান',
  Back: 'ফিরে যান',
  Edit: 'সম্পাদনা',
  Upload: 'আপলোড',
  Accept: 'গ্রহণ করুন',
  Reject: 'প্রত্যাখ্যান করুন',
  Contact: 'যোগাযোগ করুন',
  'Report issue': 'সমস্যা জানান',
  'Customer contact is not available for this delivery.':
    'এই ডেলিভারির জন্য গ্রাহকের যোগাযোগের তথ্য নেই।',
  'Collect {amount}': '{amount} সংগ্রহ করুন',
  'Customer contact is not shared for this delivery. Use support if you need help.':
    'এই ডেলিভারির জন্য গ্রাহকের যোগাযোগ শেয়ার করা হয়নি। সাহায্য প্রয়োজন হলে সাপোর্ট ব্যবহার করুন।',
  'Recipient name (optional)': 'প্রাপকের নাম (ঐচ্ছিক)',
  'Who received the order?': 'অর্ডারটি কে নিয়েছেন?',
  'Handover note (optional)': 'হ্যান্ডওভার নোট (ঐচ্ছিক)',
  'Gate, floor or a short handover note': 'গেট, ফ্লোর বা সংক্ষিপ্ত হ্যান্ডওভার নোট',
  'Follow my location': 'আমার অবস্থান অনুসরণ করুন',
  'Share location now': 'এখনই অবস্থান শেয়ার করুন',
  'Stop following my location': 'আমার অবস্থান অনুসরণ বন্ধ করুন',
  Cancel: 'বাতিল করুন',
  'Why are you rejecting this request?': 'আপনি এই অনুরোধটি কেন প্রত্যাখ্যান করছেন?',
  'The reason helps operations reassign the delivery.': 'কারণটি অপারেশনস দলকে ডেলিভারি পুনরায় বরাদ্দ করতে সাহায্য করে।',
  'Rejection reason': 'প্রত্যাখ্যানের কারণ',
  'Too far away': 'অনেক দূরে',
  'Vehicle issue': 'যানবাহনের সমস্যা',
  'Already on a delivery': 'ইতিমধ্যে একটি ডেলিভারিতে আছি',
  Other: 'অন্যান্য',
  Reason: 'কারণ',
  'Short reason': 'সংক্ষিপ্ত কারণ',
  'Reject request': 'অনুরোধ প্রত্যাখ্যান করুন',
  'Dark mode': 'ডার্ক মোড',
  'Switch between the light and dark interface':
    'লাইট ও ডার্ক ইন্টারফেসের মধ্যে সুইচ করুন',
  'Switch to dark mode': 'ডার্ক মোডে যান',
  'Switch to light mode': 'লাইট মোডে যান',
  'Alert sound & vibration': 'আলার্ট শব্দ ও কম্পন',
  'Play a sound and vibrate for new requests': 'নতুন অনুরোধে শব্দ ও কম্পন করুন',
  'Enter document numbers for manual verification': 'ম্যানুয়াল যাচাইয়ের জন্য নথি নম্বর লিখুন',
  'Manual review': 'ম্যানুয়াল পর্যালোচনা',
  'Document number only · manual verification': 'শুধু নথি নম্বর · ম্যানুয়াল যাচাই',
  'Document numbers are reviewed manually in this build.': 'এই বিল্ডে নথি নম্বরগুলো ম্যানুয়ালি পর্যালোচনা করা হয়।',
  'Go online': 'অনলাইন হোন',
  'Back to home': 'হোমে ফিরুন',
  'View all': 'সব দেখুন',
  'View requests': 'অনুরোধ দেখুন',
  Pending: 'অপেক্ষমাণ',
  Submitted: 'জমা দেওয়া হয়েছে',
  'Under review': 'পর্যালোচনায়',
  Approved: 'অনুমোদিত',
  Rejected: 'প্রত্যাখ্যাত',
  Cancelled: 'বাতিল',
  Completed: 'সম্পন্ন',
  Delivered: 'ডেলিভারি হয়েছে',
  Open: 'খোলা',
  Paid: 'পরিশোধিত',
  Processing: 'প্রক্রিয়াধীন',
  Recorded: 'রেকর্ড করা',
  Earned: 'অর্জিত',
  'Based on completed deliveries': 'সম্পন্ন ডেলিভারির ভিত্তিতে',
  'Last 7 days': 'শেষ ৭ দিন',
  'Last 30 days': 'শেষ ৩০ দিন',
  'This month, by date range': 'এই মাস, তারিখ পরিসর অনুযায়ী',
  'Earnings bar chart': 'আয়ের বার চার্ট',
  'Earnings for {range}': '{range}-এর আয়',
  'Completed deliveries in this range': 'এই পরিসরের সম্পন্ন ডেলিভারি',
  'No completed deliveries in this range.': 'এই পরিসরে কোনো সম্পন্ন ডেলিভারি নেই।',
  Clear: 'মুছুন',
  'No completed deliveries in this period.': 'এই সময়ে কোনো সম্পন্ন ডেলিভারি নেই।',
  'Completed deliveries in this period will appear here.': 'এই সময়ের সম্পন্ন ডেলিভারি এখানে দেখা যাবে।',
  'No payouts recorded yet. Earnings are tracked from completed deliveries; payout settlement is not connected.':
    'এখনও কোনো পেআউট রেকর্ড নেই। আয় সম্পন্ন ডেলিভারি থেকে গণনা হয়; পেআউট নিষ্পত্তি এখনও সংযুক্ত নয়।',
  'Earnings are calculated from completed deliveries in this app. Payout settlement and incentives are separate integrations.':
    'আয় এই অ্যাপে সম্পন্ন ডেলিভারি থেকে গণনা করা হয়। পেআউট নিষ্পত্তি ও ইনসেনটিভ আলাদা ইন্টিগ্রেশন।',
  Expired: 'মেয়াদ শেষ',
  'Not available': 'উপলব্ধ নয়',
  'Not added': 'যোগ করা হয়নি',
  Uploaded: 'আপলোড করা হয়েছে',
  Missing: 'অনুপস্থিত',
  Demo: 'ডেমো',
  'Next step': 'পরবর্তী ধাপ',
  'Delivery partner app': 'ডেলিভারি পার্টনার অ্যাপ',
  'On demand': 'অন ডিমান্ড',
  'Your city': 'আপনার শহর',
  'Sign in': 'সাইন ইন',
  'Use the mobile number linked to your partner account.':
    'আপনার পার্টনার অ্যাকাউন্টের সঙ্গে যুক্ত মোবাইল নম্বর ব্যবহার করুন।',
  'Mobile number': 'মোবাইল নম্বর',
  'We will send a 6-digit verification code.':
    'আমরা ৬ সংখ্যার যাচাই কোড পাঠাব।',
  'Send OTP': 'OTP পাঠান',
  'Prototype build: verification codes are simulated and no SMS is sent.':
    'প্রোটোটাইপ বিল্ড: যাচাই কোড সিমুলেট করা হয় এবং কোনো SMS পাঠানো হয় না।',
  'Enter a valid 10-digit mobile number.':
    'বৈধ ১০ সংখ্যার মোবাইল নম্বর দিন।',
  'Indian mobile numbers start with 6, 7, 8 or 9.':
    'ভারতীয় মোবাইল নম্বর ৬, ৭, ৮ বা ৯ দিয়ে শুরু হয়।',
  'Verify your number': 'আপনার নম্বর যাচাই করুন',
  'We sent a {length}-digit code to {phone}.':
    'আমরা {phone}-এ {length} সংখ্যার কোড পাঠিয়েছি।',
  'Verification code': 'যাচাই কোড',
  'Verify and continue': 'যাচাই করে চালিয়ে যান',
  'Change number': 'নম্বর পরিবর্তন করুন',
  'Back to mobile number': 'মোবাইল নম্বরে ফিরে যান',
  'Resend in {seconds}s': '{seconds} সেকেন্ডে আবার পাঠান',
  'Resend code': 'কোড আবার পাঠান',
  'No SMS is sent in this prototype. Use the code {code}.':
    'এই প্রোটোটাইপে SMS পাঠানো হয় না। কোড {code} ব্যবহার করুন।',
  'Enter the {length}-digit code to continue.':
    'চালিয়ে যেতে {length} সংখ্যার কোড দিন।',
  'This code has expired. Resend a new code to continue.':
    'এই কোডের মেয়াদ শেষ। চালিয়ে যেতে নতুন কোড পাঠান।',
  'That code is not correct. Check the digits and try again.':
    'কোডটি সঠিক নয়। অঙ্ক দেখে আবার চেষ্টা করুন।',
  Partner: 'পার্টনার',
  'Active delivery': 'সক্রিয় ডেলিভারি',
  Grocery: 'মুদি',
  Restaurant: 'রেস্টুরেন্ট',
  Prepaid: 'প্রিপেইড',
  Cash: 'নগদ',
  'Delivery partner': 'ডেলিভারি পার্টনার',
  'Open profile': 'প্রোফাইল খুলুন',
  Notifications: 'বিজ্ঞপ্তি',
  'Notifications, {count} unread': '{count}টি অপঠিত বিজ্ঞপ্তি',
  'You are Online': 'আপনি অনলাইনে আছেন',
  'You are Offline': 'আপনি অফলাইনে আছেন',
  'Receiving delivery requests': 'ডেলিভারি অনুরোধ পাচ্ছেন',
  'Go online to receive requests': 'অনুরোধ পেতে অনলাইন হোন',
  Availability: 'উপলব্ধতা',
  'Continue setup': 'সেটআপ চালিয়ে যান',
  'Track status': 'স্ট্যাটাস দেখুন',
  'Continue delivery': 'ডেলিভারি চালিয়ে যান',
  Deliveries: 'ডেলিভারি',
  Rating: 'রেটিং',
  'Quick actions': 'দ্রুত কাজ',
  'Find requests': 'অনুরোধ খুঁজুন',
  'My orders': 'আমার অর্ডার',
  Support: 'সহায়তা',
  'New requests': 'নতুন অনুরোধ',
  '{count} waiting': '{count}টি অপেক্ষমাণ',
  Offline: 'অফলাইন',
  'No requests right now. Stay online to get the next job.':
    'এখন কোনো অনুরোধ নেই। পরের কাজ পেতে অনলাইনে থাকুন।',
  'Turn on availability to start receiving nearby grocery and restaurant requests.':
    'কাছাকাছি মুদি ও রেস্টুরেন্টের অনুরোধ পেতে উপলব্ধতা চালু করুন।',
  'Application pending': 'আবেদন অপেক্ষমাণ',
  'Finish your partner setup and submit it for verification.':
    'পার্টনার সেটআপ শেষ করে যাচাইয়ের জন্য জমা দিন।',
  'Application submitted': 'আবেদন জমা হয়েছে',
  'We received your details and documents. Verification starts next.':
    'আমরা আপনার বিবরণ ও নথি পেয়েছি। এরপর যাচাই শুরু হবে।',
  'Application under review': 'আবেদন পর্যালোচনায়',
  'The verification team is checking your documents. This usually takes one working day.':
    'যাচাই দল আপনার নথি পরীক্ষা করছে। সাধারণত এক কর্মদিবস লাগে।',
  'Application approved': 'আবেদন অনুমোদিত',
  'Your partner account is approved. You can go online and receive delivery requests.':
    'আপনার পার্টনার অ্যাকাউন্ট অনুমোদিত। আপনি অনলাইনে গিয়ে ডেলিভারি অনুরোধ পেতে পারেন।',
  'Application rejected': 'আবেদন প্রত্যাখ্যাত',
  'Your application was not approved. Review the reason and contact support to continue.':
    'আপনার আবেদন অনুমোদিত হয়নি। কারণ দেখে এগিয়ে যেতে সহায়তার সঙ্গে যোগাযোগ করুন।',
  'Requests, active jobs and completed work':
    'অনুরোধ, সক্রিয় কাজ ও সম্পন্ন কাজ',
  'Delivery views': 'ডেলিভারি ভিউ',
  Available: 'উপলব্ধ',
  Active: 'সক্রিয়',
  'You are offline': 'আপনি অফলাইনে আছেন',
  'Go online to receive nearby grocery and restaurant requests.':
    'কাছাকাছি মুদি ও রেস্টুরেন্টের অনুরোধ পেতে অনলাইন হোন।',
  'No new requests': 'নতুন অনুরোধ নেই',
  'When you are online, nearby grocery and restaurant requests will appear here.':
    'অনলাইনে থাকলে কাছাকাছি মুদি ও রেস্টুরেন্টের অনুরোধ এখানে দেখাবে।',
  'No active delivery': 'কোনো সক্রিয় ডেলিভারি নেই',
  'Accept a request from the Available tab to start a delivery.':
    'ডেলিভারি শুরু করতে উপলব্ধ ট্যাব থেকে অনুরোধ গ্রহণ করুন।',
  'Open active delivery': 'সক্রিয় ডেলিভারি খুলুন',
  Batch: 'ব্যাচ',
  orders: 'অর্ডার',
  '{count} orders': '{count}টি অর্ডার',
  'Accepting applies to all {count} orders in this batch.':
    'গ্রহণ করলে এই ব্যাচের সব {count}টি অর্ডার গ্রহণ করা হবে।',
  'Waiting for the rest of a batch before it can be accepted.':
    'গ্রহণের আগে ব্যাচের বাকি অর্ডারের জন্য অপেক্ষা করা হচ্ছে।',
  'This batch has more orders than you can carry at once.':
    'এই ব্যাচে একসঙ্গে বহন করার সীমার চেয়ে বেশি অর্ডার আছে।',
  'This batch is incomplete. Wait for every order before accepting it.':
    'এই ব্যাচটি অসম্পূর্ণ। গ্রহণের আগে সব অর্ডারের জন্য অপেক্ষা করুন।',
  'This batch is incomplete. Wait for every order before rejecting it.':
    'এই ব্যাচটি অসম্পূর্ণ। প্রত্যাখ্যানের আগে সব অর্ডারের জন্য অপেক্ষা করুন।',
  'Batch requests need a live Firebase session.':
    'ব্যাচ অনুরোধের জন্য লাইভ Firebase সেশন দরকার।',
  'A batch needs at least two orders. Refresh the request list.':
    'একটি ব্যাচে অন্তত দুটি অর্ডার দরকার। অনুরোধের তালিকা রিফ্রেশ করুন।',
  'These orders do not belong to the same batch. Refresh the request list.':
    'এই অর্ডারগুলো একই ব্যাচের নয়। অনুরোধের তালিকা রিফ্রেশ করুন।',
  'This batch changed before it could be accepted. Refresh the request list.':
    'গ্রহণের আগে এই ব্যাচ বদলে গেছে। অনুরোধের তালিকা রিফ্রেশ করুন।',
  'This batch changed before it could be rejected. Refresh the request list.':
    'প্রত্যাখ্যানের আগে এই ব্যাচ বদলে গেছে। অনুরোধের তালিকা রিফ্রেশ করুন।',
  'This batch is no longer available for acceptance.':
    'এই ব্যাচটি এখন গ্রহণের জন্য উপলব্ধ নয়।',
  'This batch was partly updated. Refresh before trying again.':
    'এই ব্যাচটি আংশিকভাবে আপডেট হয়েছে। আবার চেষ্টার আগে রিফ্রেশ করুন।',
  'One of these orders is no longer available.':
    'এর মধ্যে একটি অর্ডার আর উপলব্ধ নেই।',
  'These orders are no longer offered to you. The list will refresh in a moment.':
    'এই অর্ডারগুলো আর আপনাকে দেওয়া নেই। তালিকা কিছুক্ষণে রিফ্রেশ হবে।',
  'No delivery in progress': 'কোনো ডেলিভারি চলছে না',
  'Accept a delivery request to see the route, timeline and delivery actions here.':
    'রুট, টাইমলাইন ও ডেলিভারি কাজ দেখতে অনুরোধ গ্রহণ করুন।',
  Pickup: 'পিকআপ',
  Drop: 'ড্রপ',
  Distance: 'দূরত্ব',
  Items: 'আইটেম',
  Payment: 'পেমেন্ট',
  Customer: 'গ্রাহক',
  'Delivery details': 'ডেলিভারি বিবরণ',
  'View delivery details': 'ডেলিভারি বিবরণ দেখুন',
  'Delivery timeline': 'ডেলিভারি টাইমলাইন',
  Requested: 'অনুরোধ করা হয়েছে',
  'Withdraw earnings': 'আয় তুলুন',
  Withdraw: 'তুলুন',
  'Available to withdraw': 'তোলার জন্য উপলব্ধ',
  'You can withdraw up to {amount}.': 'আপনি {amount} পর্যন্ত তুলতে পারেন।',
  'Withdraw all': 'সব তুলুন',
  'UPI ID': 'UPI আইডি',
  'name@bank': 'name@bank',
  'This is where the money will be sent. You can change it each time.':
    'টাকা এই UPI আইডিতেই পাঠানো হবে। আপনি প্রতিবার এটি বদলাতে পারেন।',
  'The amount will take 24 hours to credit in your account.':
    'টাকাটি আপনার অ্যাকাউন্টে জমা হতে ২৪ ঘণ্টা লাগবে।',
  'Enter a valid withdraw amount.': 'সঠিক তোলার পরিমাণ লিখুন।',
  'Enter an amount between {min} and {max}.':
    '{min} থেকে {max}-এর মধ্যে পরিমাণ লিখুন।',
  'Enter a valid UPI ID, for example name@bank.':
    'সঠিক UPI আইডি লিখুন, যেমন name@bank।',
  'Verify withdrawal': 'তোলা যাচাই করুন',
  'Withdrawal code': 'তোলার কোড',
  'We will send a {length}-digit code to your registered mobile number.':
    'আপনার নিবন্ধিত মোবাইল নম্বরে {length} সংখ্যার কোড পাঠানো হবে।',
  'Confirm withdrawal': 'তোলা নিশ্চিত করুন',
  'Withdrawal requested': 'তোলার অনুরোধ করা হয়েছে',
  Done: 'সম্পন্ন',
  'You already have a withdrawal in progress.':
    'আপনার একটি তোলার অনুরোধ আগে থেকেই প্রক্রিয়াধীন আছে।',
  'Withdrawal history': 'তোলার ইতিহাস',
  'No withdrawal requests yet.': 'এখনও কোনো তোলার অনুরোধ নেই।',
  'Withdrawals could not be loaded. Check your connection.':
    'তোলার তথ্য লোড করা যায়নি। আপনার সংযোগ পরীক্ষা করুন।',
  'The withdrawal request could not be saved. Check your connection and try again.':
    'তোলার অনুরোধ সংরক্ষণ করা যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
  Amount: 'পরিমাণ',
  'High priority': 'উচ্চ অগ্রাধিকার',
  'Pin your address on the map': 'ম্যাপে আপনার ঠিকানা চিহ্নিত করুন',
  'Search your address': 'আপনার ঠিকানা খুঁজুন',
  'Area, street or landmark': 'এলাকা, রাস্তা বা ল্যান্ডমার্ক',
  'Searching…': 'খোঁজা হচ্ছে…',
  'Address suggestions': 'ঠিকানা সূচনা',
  'Search an address, tap the map or drag the pin to mark your address.':
    'ঠিকানা খুঁজুন, ম্যাপে ট্যাপ করুন বা পিন টেনে আপনার ঠিকানা চিহ্নিত করুন।',
  'Use my location': 'আমার অবস্থান ব্যবহার করুন',
  'Map to pin your delivery address': 'ডেলিভারি ঠিকানা চিহ্নিত করার ম্যাপ',
  'Your pinned address': 'আপনার চিহ্নিত ঠিকানা',
  'Looking up the address…': 'ঠিকানা খোঁজা হচ্ছে…',
  'Address filled from the map. You can edit it above.':
    'ঠিকানা ম্যাপ থেকে ভরা হয়েছে। উপরে এটি সম্পাদনা করতে পারেন।',
  'Could not look up the address. Fill it in above.':
    'ঠিকানা খুঁজে পাওয়া যায়নি। উপরে এটি লিখুন।',
  'Tap the map or drag the pin to mark your address.':
    'আপনার ঠিকানা চিহ্নিত করতে ম্যাপে ট্যাপ করুন বা পিন টানুন।',
  'Location permission was not granted. Tap the map to pin your address instead.':
    'অবস্থানের অনুমতি দেওয়া হয়নি। এর বদলে ম্যাপে ট্যাপ করে ঠিকানা চিহ্নিত করুন।',
  'Pin your delivery address on the map.':
    'ম্যাপে আপনার ডেলিভারি ঠিকানা চিহ্নিত করুন।',
  'Payout UPI ID': 'পেআউট UPI আইডি',
  'Payout UPI': 'পেআউট UPI',
  'Earnings and withdrawals are sent to this UPI ID.':
    'আয় ও উত্তোলন এই UPI আইডিতেই পাঠানো হয়।',
  'Use a UPI ID linked to your own bank account.':
    'আপনার নিজের ব্যাংক অ্যাকাউন্টের সাথে যুক্ত UPI আইডি ব্যবহার করুন।',
  'You can change this for each withdrawal from the Earnings screen.':
    'আয় স্ক্রিন থেকে প্রতিবার উত্তোলনের জন্য এটি বদলাতে পারেন।',
  'Earnings, withdrawals and the payment QR use this UPI.':
    'আয়, উত্তোলন ও পেমেন্ট QR এই UPI ব্যবহার করে।',
  'Not set': 'সেট করা নেই',
  Add: 'যোগ করুন',
  'Save UPI': 'UPI সংরক্ষণ করুন',
  'You can change it any time.': 'আপনি এটি যেকোনো সময় বদলাতে পারেন।',
  'Add a payout UPI to show the payment QR.':
    'পেমেন্ট QR দেখাতে পেআউট UPI যোগ করুন।',
  'Add payout UPI': 'পেআউট UPI যোগ করুন',
  'Your payout UPI could not be saved. Try again.':
    'আপনার পেআউট UPI সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।',
  'KYC & payout': 'KYC ও পেআউট',
  'Your payment QR': 'আপনার পেমেন্ট QR',
  'Scan to pay this UPI ID': 'এই UPI আইডিতে পেমেন্ট করতে স্ক্যান করুন',
  'Amount filled: {amount}': 'পরিমাণ ভরা হয়েছে: {amount}',
  'Go to map with live route': 'লাইভ রুটসহ ম্যাপে যান',
  'Opens Google Maps with live traffic and turn-by-turn directions.':
    'লাইভ ট্রাফিক ও ধাপে ধাপে দিকনির্দেশসহ Google Maps খোলে।',
  Accepted: 'গৃহীত',
  'Received by': 'গ্রহণকারী',
  'Handover note': 'হস্তান্তর নোট',
  'Delivery note': 'ডেলিভারি নোট',
  'Deliver to': 'এখানে ডেলিভারি করুন',
  'Delivery progress': 'ডেলিভারি অগ্রগতি',
  'Customer note': 'গ্রাহকের নোট',
  "Verify buyer's code": 'ক্রেতার কোড যাচাই করুন',
  'Ask the buyer to share the 4-digit code shown in their app.':
    'ক্রেতাকে তাঁর অ্যাপে দেখানো ৪ সংখ্যার কোড শেয়ার করতে বলুন।',
  'The buyer can scan this to pay before showing the delivery code.':
    'ক্রেতা ডেলিভারি কোড দেখানোর আগে পেমেন্টের জন্য এটি স্ক্যান করতে পারেন।',
  "Buyer's delivery code": 'ক্রেতার ডেলিভারি কোড',
  '4-digit code': '৪ সংখ্যার কোড',
  'No buyer code has arrived yet. Use the demo code shown above for testing, or contact operations.':
    'ক্রেতার কোড এখনও আসেনি। পরীক্ষার জন্য উপরে দেখানো ডেমো কোড ব্যবহার করুন অথবা অপারেশনস দলের সাথে যোগাযোগ করুন।',
  'Complete delivery': 'ডেলিভারি সম্পন্ন করুন',
  'Delivery completed': 'ডেলিভারি সম্পন্ন',
  'What went wrong?': 'কী সমস্যা হয়েছে?',
  'This cancels the delivery and informs support.':
    'এতে ডেলিভারি বাতিল হবে এবং সহায়তা দলকে জানানো হবে।',
  'Customer is unreachable': 'গ্রাহকের সঙ্গে যোগাযোগ হচ্ছে না',
  'Address could not be found': 'ঠিকানা পাওয়া যায়নি',
  'Order was damaged': 'অর্ডার নষ্ট হয়েছে',
  'Vehicle breakdown': 'যানবাহন নষ্ট হয়েছে',
  'Customer refused the order': 'গ্রাহক অর্ডার নিতে রাজি হননি',
  'Cancel delivery': 'ডেলিভারি বাতিল করুন',
  'Why cancel this delivery?': 'এই ডেলিভারি কেন বাতিল করবেন?',
  'Message customer': 'গ্রাহককে বার্তা পাঠান',
  'In-app messages': 'অ্যাপের বার্তা',
  'Messages with the customer': 'গ্রাহকের সাথে বার্তা',
  'No messages yet': 'এখনও কোনো বার্তা নেই',
  'Send an update about the pickup, the route or the handover.':
    'পিকআপ, পথ বা হ্যান্ডওভার সম্পর্কে আপডেট পাঠান।',
  'Demo build: only your messages are shown.':
    'ডেমো বিল্ড: শুধু আপনার বার্তা দেখানো হয়।',
  Message: 'বার্তা',
  'Type a message…': 'বার্তা লিখুন…',
  Send: 'পাঠান',
  'Messages could not be loaded. Check your connection.':
    'বার্তা লোড করা যায়নি। আপনার সংযোগ পরীক্ষা করুন।',
  'The message could not be sent. Try again.':
    'বার্তা পাঠানো যায়নি। আবার চেষ্টা করুন।',
  'Sign in again to message the customer.':
    'গ্রাহককে বার্তা পাঠাতে আবার সাইন ইন করুন।',
  'I have reached the pickup': 'আমি পিকআপে পৌঁছেছি',
  'Confirm pickup': 'পিকআপ নিশ্চিত করুন',
  'Start the delivery': 'ডেলিভারি শুরু করুন',
  'I have reached the drop': 'আমি ড্রপে পৌঁছেছি',
  'Enter the 4-digit code shown in the buyer app.':
    'ক্রেতার অ্যাপে দেখানো ৪ সংখ্যার কোড দিন।',
  'That code does not match. Ask the buyer again and retry.':
    'কোড মেলেনি। ক্রেতাকে আবার জিজ্ঞাসা করে চেষ্টা করুন।',
  'New request': 'নতুন অনুরোধ',
  'Order accepted': 'অর্ডার গ্রহণ হয়েছে',
  'At pickup': 'পিকআপে',
  'Picked up': 'পিকআপ হয়েছে',
  'On the way': 'পথে',
  'At drop': 'ড্রপে',
  'Every delivery you have completed or cancelled':
    'আপনার সম্পন্ন বা বাতিল প্রতিটি ডেলিভারি',
  'Search by delivery ID or customer': 'ডেলিভারি ID বা গ্রাহক দিয়ে খুঁজুন',
  'Search deliveries': 'ডেলিভারি খুঁজুন',
  'Filter deliveries': 'ডেলিভারি ফিল্টার করুন',
  All: 'সব',
  '{count} delivered': '{count}টি ডেলিভারি হয়েছে',
  '{count} cancelled': '{count}টি বাতিল হয়েছে',
  'Cancelled by you': 'আপনার দ্বারা বাতিল',
  'You declined this request.': 'আপনি এই অনুরোধ প্রত্যাখ্যান করেছেন।',
  'Cancelled by operations.': 'অপারেশনস দ্বারা বাতিল।',
  '{amount} earned': '{amount} আয়',
  'No deliveries found': 'কোনো ডেলিভারি পাওয়া যায়নি',
  'Try a different search term or status filter.':
    'অন্য অনুসন্ধান বা স্ট্যাটাস ফিল্টার চেষ্টা করুন।',
  'Not completed': 'সম্পন্ন হয়নি',
  'Payouts, incentives and delivery earnings':
    'পেআউট, ইনসেনটিভ ও ডেলিভারি আয়',
  'Earnings period': 'আয়ের সময়কাল',
  Today: 'আজ',
  Week: 'সপ্তাহ',
  Month: 'মাস',
  Year: 'বছর',
  "Today's earnings": 'আজকের আয়',
  'This week': 'এই সপ্তাহ',
  'This month': 'এই মাস',
  "This year's earnings": 'এই বছরের আয়',
  'Earnings for {year}': '{year} সালের আয়',
  '{year}, by month': '{year}, মাস অনুযায়ী',
  'Select year': 'বছর নির্বাচন করুন',
  'Total earnings till now': 'এখন পর্যন্ত মোট আয়',
  'All time': 'সর্বকালের',
  'Every completed delivery, every year': 'প্রতিটি সম্পন্ন ডেলিভারি, প্রতিটি বছর',
  'Earnings by year': 'বছর অনুযায়ী আয়',
  'View {year} earnings': '{year} সালের আয় দেখুন',
  'This year': 'এই বছর',
  'Since {year}': '{year} থেকে',
  '{count} deliveries': '{count} ডেলিভারি',
  'Demo yearly total including incentives':
    'ইনসেনটিভসহ ডেমো বার্ষিক মোট',
  'Includes {amount} of incentives': '{amount} ইনসেনটিভ অন্তর্ভুক্ত',
  'This period': 'এই সময়কাল',
  'Avg. per delivery': 'প্রতি ডেলিভারিতে গড়',
  'After incentives': 'ইনসেনটিভের পরে',
  'Earnings trend': 'আয়ের প্রবণতা',
  'Today, by time of day': 'আজ, সময় অনুযায়ী',
  'Recent deliveries': 'সাম্প্রতিক ডেলিভারি',
  Payouts: 'পেআউট',
  'Demo data for this phase. Earnings will come from live delivery and payment records after the backend integration.':
    'এই ধাপে ডেমো ডেটা। ব্যাকএন্ড যুক্ত হলে আয় লাইভ ডেলিভারি ও পেমেন্ট রেকর্ড থেকে আসবে।',
  '{count} unread': '{count}টি অপঠিত',
  'You are all caught up': 'সব পড়া হয়েছে',
  'Mark all as read': 'সব পঠিত করুন',
  'No notifications': 'কোনো বিজ্ঞপ্তি নেই',
  'Delivery requests, payment updates and account messages will appear here.':
    'ডেলিভারি অনুরোধ, পেমেন্ট আপডেট ও অ্যাকাউন্ট বার্তা এখানে দেখাবে।',
  'New grocery request nearby': 'কাছাকাছি নতুন মুদির অনুরোধ',
  'FreshMart Grocery to New Town, about 5.1 km. Accept before the timer ends.':
    'ফ্রেশমার্ট গ্রোসারি থেকে নিউ টাউন, প্রায় ৫.১ কিমি। সময় শেষের আগে গ্রহণ করুন।',
  'Weekly payout is being processed': 'সাপ্তাহিক পেআউট প্রক্রিয়াধীন',
  '₹7,480 for the week of 27 Oct is expected in your bank account on 05 Nov.':
    '২৭ অক্টোবরের সপ্তাহের ₹৭,৪৮০ ০৫ নভেম্বর আপনার ব্যাঙ্ক অ্যাকাউন্টে আসার কথা।',
  'Complete your onboarding': 'আপনার অনবোর্ডিং সম্পূর্ণ করুন',
  'Add your address, KYC documents and bank details to get approved for deliveries.':
    'ডেলিভারির জন্য অনুমোদন পেতে ঠিকানা, KYC নথি ও ব্যাঙ্ক বিবরণ যোগ করুন।',
  'Delivery #DEL7842 completed': 'ডেলিভারি #DEL7842 সম্পন্ন',
  '₹72 was added to today’s earnings. Thanks for delivering on time.':
    'আজকের আয়ে ₹৭২ যোগ হয়েছে। সময়মতো ডেলিভারির জন্য ধন্যবাদ।',
  'Restaurant request missed': 'রেস্টুরেন্টের অনুরোধ মিস হয়েছে',
  'You did not respond to a request from Spice Villa in time.':
    'আপনি স্পাইস ভিলার অনুরোধে সময়মতো সাড়া দেননি।',
  'Help & support': 'সহায়তা ও সমর্থন',
  'FAQs and support tickets': 'সাধারণ প্রশ্ন ও সহায়তা টিকিট',
  'Frequently asked': 'সাধারণত জিজ্ঞাসিত',
  'When do I receive my weekly payout?': 'আমার সাপ্তাহিক পেআউট কখন আসে?',
  'Payouts are processed every Monday for the previous Monday to Sunday period. It can take up to two working days for the amount to reach your bank account.':
    'আগের সোমবার থেকে রবিবারের পেআউট প্রতি সোমবার প্রক্রিয়া করা হয়। ব্যাঙ্ক অ্যাকাউন্টে আসতে দুই কর্মদিবস পর্যন্ত লাগতে পারে।',
  'Why can I not go online?': 'আমি কেন অনলাইনে যেতে পারছি না?',
  'Going online needs an approved account. Finish your onboarding, KYC and bank details, and wait for the verification team to approve your profile.':
    'অনলাইনে যেতে অনুমোদিত অ্যাকাউন্ট দরকার। অনবোর্ডিং, KYC ও ব্যাঙ্ক বিবরণ সম্পূর্ণ করে যাচাই দলের অনুমোদনের অপেক্ষা করুন।',
  'What should I do if a customer is unreachable?':
    'গ্রাহকের সঙ্গে যোগাযোগ না হলে কী করব?',
  'Call the customer twice and wait at the address for five minutes. Then use Report an issue on the active delivery screen so the support team can help.':
    'গ্রাহককে দুইবার কল করুন এবং ঠিকানায় পাঁচ মিনিট অপেক্ষা করুন। তারপর সক্রিয় ডেলিভারি স্ক্রিনে সমস্যা জানান যাতে সহায়তা দল সাহায্য করতে পারে।',
  'How is my delivery earnings calculated?': 'ডেলিভারি আয় কীভাবে হিসাব হয়?',
  'Earnings combine a base fee, distance pay and any active incentive. The amount offered is shown before you accept a request.':
    'আয়ে বেস ফি, দূরত্বের পেমেন্ট ও সক্রিয় ইনসেনটিভ থাকে। অনুরোধ গ্রহণের আগে পরিমাণ দেখানো হয়।',
  'Can I update my documents later?': 'আমি কি পরে নথি আপডেট করতে পারব?',
  'Yes. Uploaded documents can be replaced from your profile when they are near expiry or if the review team asks for a clearer copy.':
    'হ্যাঁ। মেয়াদ শেষের কাছাকাছি হলে বা পর্যালোচনা দল স্পষ্ট কপি চাইলে প্রোফাইল থেকে নথি বদলানো যায়।',
  'Raise a ticket': 'টিকিট তৈরি করুন',
  'Our team replies within one working day.':
    'আমাদের দল এক কর্মদিবসে উত্তর দেয়।',
  Subject: 'বিষয়',
  'Short summary of the issue': 'সমস্যার সংক্ষিপ্ত সারাংশ',
  'Describe the issue': 'সমস্যা বর্ণনা করুন',
  'What happened, and when?': 'কী হয়েছে এবং কখন?',
  'Add a short subject for your issue.': 'সমস্যার জন্য ছোট বিষয় লিখুন।',
  'Describe the issue in a little more detail.':
    'সমস্যাটি একটু বিস্তারিত বলুন।',
  'Ticket created. You can track its status below.':
    'টিকিট তৈরি হয়েছে। নিচে এর স্ট্যাটাস দেখুন।',
  'Submit ticket': 'টিকিট জমা দিন',
  'Your tickets': 'আপনার টিকিট',
  'You have not raised any tickets yet.': 'আপনি এখনও কোনো টিকিট তৈরি করেননি।',
  'Emergency support: 1800 123 4567 (24×7)':
    'জরুরি সহায়তা: 1800 123 4567 (24×7)',
  'Partner account and settings': 'পার্টনার অ্যাকাউন্ট ও সেটিংস',
  'Partner ID · {id}': 'পার্টনার ID · {id}',
  '{rating} rating': '{rating} রেটিং',
  'address not added': 'ঠিকানা যোগ করা হয়নি',
  Vehicle: 'যানবাহন',
  'Walking delivery': 'হেঁটে ডেলিভারি',
  'Model not added': 'মডেল যোগ করা হয়নি',
  'No vehicle, licence or registration needed':
    'যানবাহন, লাইসেন্স বা নিবন্ধন প্রয়োজন নেই',
  'No licence or registration needed':
    'লাইসেন্স বা নিবন্ধন প্রয়োজন নেই',
  'Registration number not added': 'নিবন্ধন নম্বর যোগ করা হয়নি',
  Documents: 'নথি',
  'Aadhaar card': 'আধার কার্ড',
  'PAN card': 'PAN কার্ড',
  'Driving licence': 'ড্রাইভিং লাইসেন্স',
  'Vehicle RC': 'যানবাহনের RC',
  Application: 'আবেদন',
  'Application status': 'আবেদনের অবস্থা',
  'Track verification progress': 'যাচাইয়ের অগ্রগতি দেখুন',
  Preferences: 'পছন্দসমূহ',
  'App language': 'অ্যাপের ভাষা',
  'Request alerts': 'অনুরোধের সতর্কতা',
  'Notify me about new delivery requests':
    'নতুন ডেলিভারি অনুরোধের জন্য জানান',
  'Continue partner setup': 'পার্টনার সেটআপ চালিয়ে যান',
  'View partner details': 'পার্টনার বিবরণ দেখুন',
  'Sign out': 'সাইন আউট',
  'Fafo Delivery Partner App · Prototype build':
    'ফাফো ডেলিভারি পার্টনার অ্যাপ · প্রোটোটাইপ বিল্ড',
  'On foot': 'হেঁটে',
  Bike: 'বাইক',
  Scooter: 'স্কুটার',
  Bicycle: 'সাইকেল',
  'Partner verification': 'পার্টনার যাচাই',
  'Current status': 'বর্তমান অবস্থা',
  'Last update': 'শেষ আপডেট',
  'Not yet': 'এখনও নয়',
  Progress: 'অগ্রগতি',
  'Application started': 'আবেদন শুরু হয়েছে',
  'Details and documents received': 'বিবরণ ও নথি পাওয়া গেছে',
  'Verification team checks your documents':
    'যাচাই দল আপনার নথি পরীক্ষা করে',
  Decision: 'সিদ্ধান্ত',
  'Account ready for deliveries': 'ডেলিভারির জন্য অ্যাকাউন্ট প্রস্তুত',
  'Application not approved': 'আবেদন অনুমোদিত হয়নি',
  'Approval or rejection': 'অনুমোদন বা প্রত্যাখ্যান',
  'Contact support to understand what needs to change before you apply again.':
    'আবার আবেদন করার আগে কী পরিবর্তন করতে হবে জানতে সহায়তার সঙ্গে যোগাযোগ করুন।',
  'Contact support': 'সহায়তার সঙ্গে যোগাযোগ করুন',
  'Preview another status (demo)': 'অন্য স্ট্যাটাস দেখুন (ডেমো)',
  'No verification service is connected in this prototype. Use these to preview each stage.':
    'এই প্রোটোটাইপে যাচাই পরিষেবা যুক্ত নেই। এগুলো দিয়ে প্রতিটি ধাপ দেখুন।',
  'Status is demo data until the verification service is connected.':
    'যাচাই পরিষেবা যুক্ত হওয়া পর্যন্ত স্ট্যাটাস ডেমো ডেটা।',
  'Partner Onboarding': 'পার্টনার অনবোর্ডিং',
  Yes: 'হ্যাঁ',
  No: 'না',
  'Were you referred by a seller?': 'আপনাকে কি কোনো বিক্রেতা রেফার করেছেন?',
  'Seller shop name': 'বিক্রেতার দোকানের নাম',
  'Enter the shop name': 'দোকানের নাম লিখুন',
  'Shop is not existed': 'দোকানটি নেই',
  'Checking shop…': 'দোকান যাচাই করা হচ্ছে…',
  'Shop verified': 'দোকান যাচাই হয়েছে',
  'Could not verify the shop right now. Check the connection and retry.':
    'এখন দোকান যাচাই করা যায়নি। সংযোগ দেখে আবার চেষ্টা করুন।',
  'Shop verification is not configured yet. Try again later.':
    'দোকান যাচাই এখনও কনফিগার করা হয়নি। পরে আবার চেষ্টা করুন।',
  'Retry verification': 'আবার যাচাই করুন',
  'Verify shop': 'দোকান যাচাই করুন',
  'Your seller referral is saved locally and will sync after the next backend update.':
    'আপনার বিক্রেতা রেফারেল এই ডিভাইসে সংরক্ষিত আছে এবং পরবর্তী ব্যাকএন্ড আপডেটের পরে সিঙ্ক হবে।',
  'Verify the referred shop before continuing.':
    'এগিয়ে যাওয়ার আগে রেফার করা দোকান যাচাই করুন।',
  '{percent}% complete': '{percent}% সম্পূর্ণ',
  'Step {step} of {total}': 'ধাপ {step} / {total}',
  Personal: 'ব্যক্তিগত',
  KYC: 'KYC',
  Training: 'প্রশিক্ষণ',
  Review: 'পর্যালোচনা',
  'Personal Details': 'ব্যক্তিগত বিবরণ',
  'Tell us about yourself': 'আপনার সম্পর্কে বলুন',
  'Profile photo': 'প্রোফাইল ছবি',
  'Tap the photo to change it · max 2 MB':
    'পরিবর্তন করতে ছবিতে ট্যাপ করুন · সর্বোচ্চ ২ MB',
  'Clear front-facing photo, JPG or PNG · max 2 MB':
    'স্পষ্ট সামনের ছবি, JPG বা PNG · সর্বোচ্চ ২ MB',
  'Full name': 'পুরো নাম',
  'Name as on documents': 'নথি অনুযায়ী নাম',
  'Your verified number cannot be changed here.':
    'যাচাই করা নম্বর এখানে পরিবর্তন করা যায় না।',
  Email: 'ইমেল',
  'Date of birth': 'জন্ম তারিখ',
  City: 'শহর',
  Address: 'ঠিকানা',
  'House, street, area': 'বাড়ি, রাস্তা, এলাকা',
  'PIN code': 'PIN কোড',
  'Preferred delivery location': 'পছন্দের ডেলিভারি স্থান',
  'Pin the area you want to start deliveries from.':
    'যে এলাকা থেকে ডেলিভারি শুরু করতে চান সেটি পিন করুন।',
  'KYC Verification': 'KYC যাচাই',
  'Each file must be JPG or PDF and within 2 MB':
    'প্রতিটি ফাইল JPG বা PDF এবং ২ MB-এর মধ্যে হতে হবে',
  'Front and back, JPG or PDF · max 2 MB':
    'সামনে ও পিছনে, JPG বা PDF · সর্বোচ্চ ২ MB',
  'Clear photo of the card · max 2 MB':
    'কার্ডের স্পষ্ট ছবি · সর্বোচ্চ ২ MB',
  'Needed for motorised vehicles · max 2 MB':
    'মোটরযানের জন্য প্রয়োজন · সর্বোচ্চ ২ MB',
  'Registration certificate · max 2 MB': 'নিবন্ধন সার্টিফিকেট · সর্বোচ্চ ২ MB',
  'Verification status': 'যাচাইয়ের অবস্থা',
  'Documents are checked after you submit, usually within one working day.':
    'জমা দেওয়ার পর নথি পরীক্ষা করা হয়, সাধারণত এক কর্মদিবসে।',
  'Bank account details': 'ব্যাঙ্ক অ্যাকাউন্টের বিবরণ',
  'Account holder name': 'অ্যাকাউন্ট হোল্ডারের নাম',
  'Account number': 'অ্যাকাউন্ট নম্বর',
  'IFSC code': 'IFSC কোড',
  'Find this on your cheque book or bank app.':
    'চেক বই বা ব্যাঙ্ক অ্যাপে দেখুন।',
  'Vehicle Details': 'যানবাহনের বিবরণ',
  'Provide your vehicle and licence information':
    'আপনার যানবাহন ও লাইসেন্সের তথ্য দিন',
  'Vehicle type': 'যানবাহনের ধরন',
  'Registration number': 'নিবন্ধন নম্বর',
  'Enter the number printed on the number plate.':
    'নম্বর প্লেটে লেখা নম্বর দিন।',
  'Walking deliveries do not need a licence or registration.':
    'হেঁটে ডেলিভারির জন্য লাইসেন্স বা নিবন্ধন লাগে না।',
  'Bicycles do not need a licence or registration number.':
    'সাইকেলের জন্য লাইসেন্স বা নিবন্ধন নম্বর লাগে না।',
  'Vehicle model': 'যানবাহনের মডেল',
  'Vehicle colour': 'যানবাহনের রঙ',
  'Update your email, address and vehicle':
    'আপনার ইমেল, ঠিকানা ও যানবাহন হালনাগাদ করুন',
  'Contact details': 'যোগাযোগের বিবরণ',
  'Used for delivery updates and account notices.':
    'ডেলিভারি আপডেট ও অ্যাকাউন্ট বিজ্ঞপ্তির জন্য ব্যবহৃত হয়।',
  'Your verified mobile number and name cannot be changed here. Contact support to correct verified KYC details.':
    'আপনার যাচাই করা মোবাইল নম্বর ও নাম এখানে বদলানো যায় না। যাচাই করা KYC বিবরণ সংশোধনের জন্য সহায়তার সঙ্গে যোগাযোগ করুন।',
  'Vehicle details': 'যানবাহনের বিবরণ',
  'Keep this up to date so dispatch assigns suitable jobs.':
    'এটি হালনাগাদ রাখুন যাতে ডিসপ্যাচ উপযুক্ত কাজ দিতে পারে।',
  'Driving licence (verified): {number}':
    'ড্রাইভিং লাইসেন্স (যাচাইকৃত): {number}',
  'Your driving licence is missing. Contact support before switching to a bike or scooter.':
    'আপনার ড্রাইভিং লাইসেন্স নেই। বাইক বা স্কুটার বাছাই করার আগে সহায়তার সঙ্গে যোগাযোগ করুন।',
  'Your driving licence is missing or invalid. Contact support before switching to a bike or scooter.':
    'আপনার ড্রাইভিং লাইসেন্স নেই বা অবৈধ। বাইক বা স্কুটার বাছাই করার আগে সহায়তার সঙ্গে যোগাযোগ করুন।',
  'Save changes': 'পরিবর্তন সংরক্ষণ করুন',
  'Could not save your details. Check your connection and try again.':
    'আপনার বিবরণ সংরক্ষণ করা যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
  'Training & Onboarding': 'প্রশিক্ষণ ও অনবোর্ডিং',
  'Complete every module before your account is approved':
    'অ্যাকাউন্ট অনুমোদনের আগে প্রতিটি মডিউল সম্পূর্ণ করুন',
  'Review & Submit': 'পর্যালোচনা ও জমা দিন',
  'Check your details before sending them for verification':
    'যাচাইয়ের জন্য পাঠানোর আগে বিবরণ দেখুন',
  'KYC & bank': 'KYC ও ব্যাঙ্ক',
  'Profile photo added': 'প্রোফাইল ছবি যোগ করা হয়েছে',
  'Profile photo not added (optional)': 'প্রোফাইল ছবি যোগ করা হয়নি (ঐচ্ছিক)',
  '(optional)': 'ঐচ্ছিক',
  'Profile photo missing': 'প্রোফাইল ছবি নেই',
  uploaded: 'আপলোড করা হয়েছে',
  missing: 'নেই',
  'Walking delivery partner': 'হেঁটে ডেলিভারি পার্টনার',
  'On foot · no vehicle, licence or registration needed':
    'পায়ে হেঁটে · যানবাহন, লাইসেন্স বা নিবন্ধন প্রয়োজন নেই',
  '{completed} of {total} modules complete':
    '{total}-এর মধ্যে {completed}টি মডিউল সম্পূর্ণ',
  'By submitting, you confirm these details are correct. The review team may contact you for clearer documents.':
    'জমা দিয়ে আপনি নিশ্চিত করছেন যে বিবরণ সঠিক। পর্যালোচনা দল স্পষ্ট নথির জন্য যোগাযোগ করতে পারে।',
  'Submit application': 'আবেদন জমা দিন',
  'Go back': 'ফিরে যান',
  'Partner setup': 'পার্টনার সেটআপ',
  'Track application status': 'আবেদনের অবস্থা দেখুন',
  'Submitted on {date}.': '{date}-এ জমা দেওয়া হয়েছে।',
  'Upload a profile photo to continue.':
    'চালিয়ে যেতে প্রোফাইল ছবি আপলোড করুন।',
  'Enter your full name as it appears on your documents.':
    'নথি অনুযায়ী আপনার পুরো নাম দিন।',
  'Enter a valid email address.': 'বৈধ ইমেল ঠিকানা দিন।',
  'Enter your date of birth.': 'আপনার জন্ম তারিখ দিন।',
  'Enter a valid date of birth.': 'বৈধ জন্ম তারিখ দিন।',
  'Date of birth cannot be in the future.':
    'জন্ম তারিখ ভবিষ্যতের হতে পারে না।',
  'You must be at least 18 years old to deliver with Fafo.':
    'ফাফোর সঙ্গে ডেলিভারির জন্য আপনার বয়স কমপক্ষে ১৮ বছর হতে হবে।',
  'Enter your city.': 'আপনার শহর দিন।',
  'Enter your current address.': 'আপনার বর্তমান ঠিকানা দিন।',
  'Enter a 6-digit PIN code.': '৬ সংখ্যার PIN কোড দিন।',
  "Enter the account holder's name.": 'অ্যাকাউন্ট হোল্ডারের নাম দিন।',
  'Enter a valid bank account number.': 'বৈধ ব্যাঙ্ক অ্যাকাউন্ট নম্বর দিন।',
  'Enter a valid IFSC code, for example HDFC0001234.':
    'বৈধ IFSC কোড দিন, যেমন HDFC0001234।',
  'Enter your vehicle model.': 'আপনার যানবাহনের মডেল দিন।',
  'Enter a valid registration number, for example WB02AB1234.':
    'বৈধ নিবন্ধন নম্বর দিন, যেমন WB02AB1234।',
  'Complete every training topic to continue.':
    'চালিয়ে যেতে প্রতিটি প্রশিক্ষণ বিষয় সম্পূর্ণ করুন।',
  'Choose a JPG or PNG image.': 'JPG বা PNG ছবি বাছাই করুন।',
  'Choose an image smaller than 2 MB.': '২ MB-এর ছোট ছবি বাছাই করুন।',
  'Could not read that image. Try another file.':
    'ছবিটি পড়া যায়নি। অন্য ফাইল চেষ্টা করুন।',
  'File is larger than 2 MB. Choose a smaller file.':
    'ফাইল ২ MB-এর বেশি। ছোট ফাইল বাছাই করুন।',
  'Welcome to PicDrop + HopNgo': 'পিকড্রপ + হপএনগোতে স্বাগতম',
  'How to Accept Delivery Orders': 'ডেলিভারি অর্ডার কীভাবে গ্রহণ করবেন',
  'Pickup & Delivery Process': 'পিকআপ ও ডেলিভারি প্রক্রিয়া',
  'Customer Interaction Guidelines': 'গ্রাহক যোগাযোগ নির্দেশিকা',
  'Delivery Safety & Best Practices': 'ডেলিভারি নিরাপত্তা ও সেরা অনুশীলন',
  'Training progress': 'প্রশিক্ষণ অগ্রগতি',
  '{completed} of {total} completed': '{total}-এর মধ্যে {completed}টি সম্পূর্ণ',
  'Watch each short module; it marks complete when the video ends.':
    'প্রতিটি ছোট মডিউল দেখুন; ভিডিও শেষ হলে সেটি নিজেই সম্পূর্ণ হিসেবে চিহ্নিত হয়।',
  'Tap to watch': 'দেখতে ট্যাপ করুন',
  'Choose your language': 'আপনার ভাষা বাছাই করুন',
  'You can change this later in Profile.':
    'আপনি এটি পরে প্রোফাইলে বদলাতে পারেন।',
  'Preferred language': 'পছন্দের ভাষা',
  'Play module video': 'মডিউল ভিডিও চালান',
  'Tap to open this range': 'এই রেঞ্জ খুলতে ট্যাপ করুন',
  'Loading video…': 'ভিডিও লোড হচ্ছে…',
  'Video could not be loaded': 'ভিডিও লোড করা যায়নি',
  'Close the player and try again.': 'প্লেয়ার বন্ধ করে আবার চেষ্টা করুন।',
  'Close': 'বন্ধ করুন',
  'Partner app': 'পার্টনার অ্যাপ',
  'Deliver on your terms.': 'নিজের শর্তে ডেলিভারি করুন।',
  'Enter mobile number': 'মোবাইল নম্বর লিখুন',
  'Key points': 'মূল বিষয়',
  'Mark as complete': 'সম্পূর্ণ হিসেবে চিহ্নিত করুন',
  'Mark as not complete': 'অসম্পূর্ণ হিসেবে চিহ্নিত করুন',
  'How the partner app fits into your working day.':
    'পার্টনার অ্যাপ আপনার কাজের দিনে কীভাবে যুক্ত হয়।',
  'Go online only when you are ready to take requests.':
    'অনুরোধ নিতে প্রস্তুত হলে তবেই অনলাইনে যান।',
  'Each request shows the pickup, drop, distance and your earnings.':
    'প্রতিটি অনুরোধে পিকআপ, ড্রপ, দূরত্ব ও আপনার আয় দেখায়।',
  'Your application, earnings and history stay in this app.':
    'আপনার আবেদন, আয় ও ইতিহাস এই অ্যাপেই থাকে।',
  'What to check before you accept a request.':
    'অনুরোধ গ্রহণের আগে কী পরীক্ষা করবেন।',
  'Check the pickup distance, drop location and offer time limit.':
    'পিকআপের দূরত্ব, ড্রপের স্থান ও অফারের সময়সীমা দেখুন।',
  'Accept only when you can reach the pickup on time.':
    'সময়মতো পিকআপে পৌঁছাতে পারলে তবেই গ্রহণ করুন।',
  'Decline with a reason when the job does not suit you.':
    'কাজটি আপনার জন্য উপযুক্ত না হলে কারণসহ প্রত্যাখ্যান করুন।',
  'The six steps from pickup to handover.':
    'পিকআপ থেকে হস্তান্তর পর্যন্ত ছয়টি ধাপ।',
  'Mark your arrival at the pickup and confirm the item count.':
    'পিকআপে পৌঁছে আগমন নিশ্চিত করুন এবং আইটেম সংখ্যা মিলিয়ে নিন।',
  'Update every stage so the customer can follow the progress.':
    'প্রতিটি ধাপ হালনাগাদ করুন যাতে গ্রাহক অগ্রগতি দেখতে পান।',
  'Close the delivery with the customer code at the drop.':
    'ড্রপে গ্রাহকের কোড দিয়ে ডেলিভারি সম্পূর্ণ করুন।',
  'Simple habits that keep customers informed and calm.':
    'সহজ অভ্যাস যা গ্রাহককে তথ্য ও আস্থা দেয়।',
  "Use the app's contact action instead of sharing your number.":
    'নিজের নম্বর শেয়ার না করে অ্যাপের যোগাযোগ বিকল্প ব্যবহার করুন।',
  'Keep the package sealed and handle it carefully.':
    'প্যাকেজ সিল করে রাখুন এবং সাবধানে বহন করুন।',
  'Stay polite, and contact support instead of arguing.':
    'ভদ্র থাকুন এবং তর্ক না করে সহায়তার সঙ্গে যোগাযোগ করুন।',
  'Ride safe and protect the order in every weather.':
    'সব আবহাওয়ায় নিরাপদে চলুন এবং অর্ডার সুরক্ষিত রাখুন।',
  'Wear a helmet and follow traffic rules at all times.':
    'সবসময় হেলমেট পরুন এবং ট্রাফিক নিয়ম মানুন।',
  'Keep cash collections separate from your own money.':
    'নগদ সংগ্রহ নিজের টাকা থেকে আলাদা রাখুন।',
  'Report accidents or unsafe situations through Support.':
    'দুর্ঘটনা বা অনিরাপদ পরিস্থিতি সহায়তার মাধ্যমে জানান।',
  '{count} items': '{count}টি আইটেম',
  '{count} min': '{count} মিনিট',
  '{count} km': '{count} কিমি',
  'Page not found': 'পেজ পাওয়া যায়নি',
  'The link may be broken or the page may have moved':
    'লিংক ভাঙা হতে পারে বা পেজ সরে গেছে',
  'Nothing here': 'এখানে কিছু নেই',
  'The page you are looking for does not exist or may have moved.':
    'আপনি যে পেজ খুঁজছেন তা নেই বা সরে গেছে।',
  'Cash on delivery': 'ক্যাশ অন ডেলিভারি',
  Unread: 'অপঠিত',
  Resolved: 'সমাধান হয়েছে',
  '2 min': '২ মিনিট',
  '3 min': '৩ মিনিট',
  '4 min': '৪ মিনিট',
  '{count}s': '{count} সেকেন্ড',
  'Profile photo preview': 'প্রোফাইল ছবির প্রিভিউ',
  'Upload profile photo': 'প্রোফাইল ছবি আপলোড করুন',
  'Upload {document}': '{document} আপলোড করুন',
  'Map showing {pickup} to {destination}':
    '{pickup} থেকে {destination} পর্যন্ত ম্যাপ',
  OpenStreetMap: 'OpenStreetMap',
  'Name as on the bank account': 'ব্যাঙ্ক অ্যাকাউন্ট অনুযায়ী নাম',
  'Week of {date}': '{date}-এর সপ্তাহ',
  'Expected {date}': '{date} প্রত্যাশিত',
  '9 AM': 'সকাল ৯',
  '11 AM': 'সকাল ১১',
  '1 PM': 'দুপুর ১',
  '3 PM': 'দুপুর ৩',
  '5 PM': 'সন্ধ্যা ৫',
  '7 PM': 'সন্ধ্যা ৭',
  Primary: 'প্রধান',
  'Fafo Delivery Partner': 'ফাফো ডেলিভারি পার্টনার',
  'Planned in this module': 'এই মডিউলে পরিকল্পিত',
  '{label} digit {number}': '{label} সংখ্যা {number}',
  'Customer unreachable at the delivery address.':
    'ডেলিভারির ঠিকানায় গ্রাহকের সঙ্গে যোগাযোগ করা যায়নি।',
  'Aadhaar number': 'আধার নম্বর',
  '12-digit number on your Aadhaar card':
    'আধার কার্ডে লেখা 12 সংখ্যার নম্বর',
  'Enter a valid 12-digit Aadhaar number.':
    'সঠিক 12 সংখ্যার আধার নম্বর দিন।',
  'JPG / PDF': 'JPG / PDF',
  Change: 'পরিবর্তন করুন',
  'PAN number': 'PAN নম্বর',
  '10-character PAN, e.g. ABCDE1234F': '10 অক্ষরের PAN, যেমন ABCDE1234F',
  'Optional · front and back, JPG or PDF · max 2 MB':
    'ঐচ্ছিক · সামনে ও পিছন, JPG বা PDF · সর্বোচ্চ 2 MB',
  'Optional · clear photo of the card · max 2 MB':
    'ঐচ্ছিক · কার্ডের স্পষ্ট ছবি · সর্বোচ্চ 2 MB',
  'Optional · needed for motorised vehicles · max 2 MB':
    'ঐচ্ছিক · মোটরযানের জন্য প্রয়োজন · সর্বোচ্চ 2 MB',
  'Optional · registration certificate · max 2 MB':
    'ঐচ্ছিক · নিবন্ধন সার্টিফিকেট · সর্বোচ্চ 2 MB',
  'Enter a valid 10-character PAN number.':
    'সঠিক 10 অক্ষরের PAN নম্বর দিন।',
  'Licence number': 'লাইসেন্স নম্বর',
  'Licence number as printed on the card': 'লাইসেন্স কার্ডে লেখা নম্বর',
  'Enter a valid driving licence number.':
    'সঠিক ড্রাইভিং লাইসেন্স নম্বর দিন।',
  'Upload your driving licence to continue.':
    'চালিয়ে যেতে ড্রাইভিং লাইসেন্স আপলোড করুন।',
  'Required for bike or scooter · can also be entered on the vehicle step.':
    'বাইক বা স্কুটারের জন্য প্রয়োজনীয় · ভেহিকেল ধাপেও দেওয়া যেতে পারে।',
  'Registration number printed on the RC': 'RC-তে লেখা রেজিস্ট্রেশন নম্বর',
  'Upload your vehicle RC to continue.':
    'চালিয়ে যেতে গাড়ির RC আপলোড করুন।',
  'Bank passbook': 'ব্যাঙ্ক পাসবুক',
  'Passbook or cancelled cheque · JPG or PDF · max 2 MB':
    'পাসবুক বা বাতিল চেক · JPG বা PDF · সর্বোচ্চ 2 MB',
  'Could not send the code. Try again.':
    'কোড পাঠানো যায়নি। আবার চেষ্টা করুন।',
  'Enter a valid mobile number.': 'বৈধ মোবাইল নম্বর দিন।',
  'Too many attempts. Wait a few minutes and try again.':
    'অনেকবার চেষ্টা হয়েছে। কয়েক মিনিট অপেক্ষা করে আবার চেষ্টা করুন।',
  'SMS quota exceeded. Try again later.':
    'SMS কোটা শেষ। পরে আবার চেষ্টা করুন।',
  'The verification check failed. Refresh the page and try again.':
    'যাচাই ব্যর্থ হয়েছে। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।',
  'This domain is not authorized in Firebase.':
    'এই ডোমেইন Firebase-এ অনুমোদিত নয়।',
  'Phone sign-in is not enabled in Firebase.':
    'Firebase-এ ফোন সাইন-ইন চালু নেই।',
  'Network error. Check your connection and try again.':
    'নেটওয়ার্ক সমস্যা। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
  'No verification is in progress. Send a new code.':
    'কোনো যাচাই চলছে না। নতুন কোড পাঠান।',
  'Could not verify the code. Try again.':
    'কোড যাচাই করা যায়নি। আবার চেষ্টা করুন।',
  'Submitting…': 'জমা দেওয়া হচ্ছে…',
  Loading: 'লোড হচ্ছে',
  'Could not submit your application. Check your connection and try again.':
    'আবেদন জমা দেওয়া যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
  'Firebase is not connected. Reconnect from the banner, then submit again.':
    'Firebase কানেক্ট করা নেই। ব্যানার থেকে আবার সংযোগ করে আবার জমা দিন।',
  'Firestore blocked the submission. Deploy the Firestore rules, then try again.':
    'Firestore আবেদন আটকে দিয়েছে। Firestore নিয়ম ডিপ্লয় করে আবার চেষ্টা করুন।',
  'Storage blocked the upload. Deploy the Storage rules, then try again.':
    'Storage আপলোড আটকে দিয়েছে। Storage নিয়ম ডিপ্লয় করে আবার চেষ্টা করুন।',
  'Firebase Storage is not set up. Create the default Storage bucket (Firebase requires the Blaze plan), then try again.':
    'Firebase Storage সেট করা নেই। ডিফল্ট Storage বাকেট তৈরি করুন (Firebase-এর জন্য Blaze প্ল্যান প্রয়োজন), তারপর আবার চেষ্টা করুন।',
  'Firebase is unreachable. Check your connection and try again.':
    'Firebase-এ পৌঁছানো যাচ্ছে না। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
  'The Storage upload timed out. Check your connection and that Firebase Storage is enabled, then try again.':
    'Storage আপলোডের সময় শেষ হয়ে গেছে। সংযোগ পরীক্ষা করুন এবং Firebase Storage চালু আছে কিনা দেখে আবার চেষ্টা করুন।',
  'You can submit with document numbers only; selected files will not be uploaded.':
    'আপনি শুধু নথির নম্বর দিয়ে জমা দিতে পারেন; নির্বাচিত ফাইল আপলোড হবে না।',
  'Submit without documents': 'নথি ছাড়া জমা দিন',
  'Firebase is not connected': 'Firebase কানেক্ট করা নেই',
  'Unsupported Firebase project': 'অসমর্থিত Firebase প্রকল্প',
  'This session is stored only on this device. Enable Authentication and the Email/Password provider in the Firebase console, then retry.':
    'এই সেশন শুধু এই ডিভাইসে সংরক্ষিত আছে। Firebase কনসোলে Authentication এবং Email/Password প্রোভাইডার চালু করে আবার চেষ্টা করুন।',
  'Retry connection': 'সংযোগ আবার করুন',
  'Retrying…': 'আবার চেষ্টা হচ্ছে…',
  'Error: {code}': 'ত্রুটি: {code}',
  'Live updates unavailable': 'লাইভ আপডেট পাওয়া যাচ্ছে না',
  'Retry sync': 'সিঙ্ক আবার করুন',
  'Live Administrator updates are unavailable. Check your connection and retry.':
    'অ্যাডমিনিস্ট্রেটরের লাইভ আপডেট পাওয়া যাচ্ছে না। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
  'This delivery could not be synced to the Administrator console. Retry when you are back online.':
    'এই ডেলিভারিটি অ্যাডমিনিস্ট্রেটর কনসোলে সিঙ্ক করা যায়নি। অনলাইনে ফিরে আবার চেষ্টা করুন।',
  'This application has already been reviewed. Contact support to change it.':
    'এই আবেদন ইতিমধ্যে পর্যালোচনা করা হয়েছে। পরিবর্তনের জন্য সহায়তার সাথে যোগাযোগ করুন।',
  'Reviewed by {name}': '{name} দ্বারা পর্যালোচিত',
  Administrator: 'অ্যাডমিনিস্ট্রেটর',
  'Checking for new requests…': 'নতুন অনুরোধ খোঁজা হচ্ছে…',
  'Navigate to pickup': 'পিকআপে নেভিগেট করুন',
  'Navigate to drop': 'ড্রপে নেভিগেট করুন',
  'Centre on my location': 'আমার অবস্থানে সেন্টার করুন',
  You: 'আপনি',
  'Your current location': 'আপনার বর্তমান অবস্থান',
  'Current location': 'বর্তমান অবস্থান',
  'Live map, route and your last shared position':
    'লাইভ ম্যাপ, রুট এবং আপনার সর্বশেষ শেয়ার করা অবস্থান',
  'Pickup: {name}': 'পিকআপ: {name}',
  'Drop: {name}': 'ড্রপ: {name}',
  'Sharing your live location': 'আপনার লাইভ অবস্থান শেয়ার হচ্ছে',
  'Finding your location…': 'আপনার অবস্থান খোঁজা হচ্ছে…',
  'Location sharing off': 'অবস্থান শেয়ার বন্ধ আছে',
  'Location paused while the app is in the background':
    'অ্যাপ ব্যাকগ্রাউন্ডে থাকলে অবস্থান শেয়ার থেমে যায়',
  'Location permission denied — your position is not shared':
    'অবস্থানের অনুমতি দেওয়া হয়নি — আপনার অবস্থান শেয়ার হচ্ছে না',
  'Your location is temporarily unavailable':
    'আপনার অবস্থান এই মুহূর্তে পাওয়া যাচ্ছে না',
  'This device cannot share its location':
    'এই ডিভাইস তার অবস্থান শেয়ার করতে পারে না',
  'Finding your location is taking longer than usual':
    'আপনার অবস্থান খুঁজতে সাধারণের চেয়ে বেশি সময় লাগছে',
  'Route line unavailable right now. Markers still show the locations.':
    'রুট লাইন এই মুহূর্তে পাওয়া যাচ্ছে না। মার্কার এখনও অবস্থান দেখাচ্ছে।',
  'Pickup to drop': 'পিকআপ থেকে ড্রপ',
  'You to pickup': 'আপনি থেকে পিকআপ',
  'You to drop': 'আপনি থেকে ড্রপ',
  'Location unavailable for this delivery. Check back after dispatch updates the addresses.':
    'এই ডেলিভারির অবস্থান পাওয়া যাচ্ছে না। ডিসপ্যাচ ঠিকানা আপডেট করার পরে আবার দেখুন।',
  'Finish your active delivery before accepting another request.':
    'অন্য অনুরোধ গ্রহণ করার আগে আপনার চালু ডেলিভারি শেষ করুন।',
  'This request is no longer in the list. Refresh to see the latest requests.':
    'এই অনুরোধ আর তালিকায় নেই। সর্বশেষ অনুরোধ দেখতে রিফ্রেশ করুন।',
  'The delivery status could not be updated. Check your connection and try again.':
    'ডেলিভারির অবস্থা আপডেট করা যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
  'The delivery could not be cancelled. Check your connection and try again.':
    'ডেলিভারি বাতিল করা যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
  'Your location could not be shared with operations. It will retry automatically.':
    'আপনার অবস্থান অপারেশনসের সাথে শেয়ার করা যায়নি। এটি স্বয়ংক্রিয়ভাবে আবার চেষ্টা করবে।',
  New: 'নতুন',
  'No earnings recorded yet': 'এখনও কোনো আয় রেকর্ড হয়নি',
  'Completed deliveries will add their earnings here once payout recording is connected.':
    'পেআউট রেকর্ডিং যুক্ত হলে সম্পন্ন ডেলিভারির আয় এখানে দেখা যাবে।',
  'No buyer code has arrived for this delivery. Contact operations to verify the drop and complete it.':
    'এই ডেলিভারির জন্য ক্রেতার কোড আসেনি। ড্রপ যাচাই করতে ও সম্পন্ন করতে অপারেশনসের সাথে যোগাযোগ করুন।',
  'New delivery request {id}': 'নতুন ডেলিভারি অনুরোধ {id}',
  '{category} · {pickup} to {drop}. Accept before it expires.':
    '{category} · {pickup} থেকে {drop}। মেয়াদ শেষ হওয়ার আগে গ্রহণ করুন।',
  'Delivery {id} was cancelled': 'ডেলিভারি {id} বাতিল করা হয়েছে',
  '{reason}': '{reason}',
  'The offer for {id} is no longer available': '{id} এর অফার আর নেই',
  'Your account was approved': 'আপনার অ্যাকাউন্ট অনুমোদিত হয়েছে',
  'You can now go online and receive delivery requests.':
    'আপনি এখন অনলাইনে গিয়ে ডেলিভারি অনুরোধ পেতে পারেন।',
  'Your account was suspended': 'আপনার অ্যাকাউন্ট স্থগিত করা হয়েছে',
  '{reason} Check the Profile page for details.':
    '{reason} বিস্তারিত জানতে প্রোফাইল পেজ দেখুন।',
  'This request expired or was assigned to another partner.':
    'এই অনুরোধের মেয়াদ শেষ হয়েছে বা অন্য পার্টনারকে দেওয়া হয়েছে।',
  'On a delivery': 'ডেলিভারিতে আছেন',
  'Updated {time}': '{time} এ আপডেট হয়েছে',
  'Your last location may be stale': 'আপনার শেষ অবস্থান পুরোনো হতে পারে',
  'Last shared {time} · position may be outdated':
    'শেষ {time}-এ শেয়ার করা হয়েছে · অবস্থান পুরোনো হতে পারে',
  'Your KYC was approved': 'আপনার KYC অনুমোদিত হয়েছে',
  'Your documents passed verification. You can now go online and receive delivery requests.':
    'আপনার নথি যাচাই হয়েছে। আপনি এখন অনলাইনে গিয়ে ডেলিভারি অনুরোধ পেতে পারেন।',
  'Your documents passed verification.': 'আপনার নথি যাচাই হয়েছে।',
  'Your support ticket was resolved': 'আপনার সহায়তা টিকিট সমাধান হয়েছে',
  'Ticket {id} is resolved. Open Support to review it.':
    'টিকিট {id} সমাধান হয়েছে। পর্যালোচনার জন্য সহায়তা খুলুন।',
  'Payment approved': 'পেমেন্ট অনুমোদিত',
  'Payment request rejected': 'পেমেন্ট অনুরোধ প্রত্যাখ্যাত',
  '{amount} was sent to {upi}. Check Earnings for the status.':
    '{amount} {upi}-তে পাঠানো হয়েছে। অবস্থার জন্য আয় দেখুন।',
  'Request {id} was rejected. Open Earnings for details.':
    'অনুরোধ {id} প্রত্যাখ্যাত হয়েছে। বিস্তারিতের জন্য আয় খুলুন।',
}

export const translations: Record<Exclude<Language, 'en'>, Record<string, string>> =
  {
    hi: hindi,
    bn: bengali,
  }

export function translate(
  language: Language,
  key: string,
  vars?: TranslationVars,
): string {
  const template =
    language === 'en' ? key : (translations[language][key] ?? key)

  if (!vars) {
    return template
  }

  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name)
      ? String(vars[name])
      : match,
  )
}
