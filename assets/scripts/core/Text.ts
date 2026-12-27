import { sys } from 'cc';

const VI = {
    hold: 'Bố mẹ giữ nút này 1 giây nhé', title: 'Dành cho bố mẹ',
    size: 'Cỡ bàn', easy: 'Dễ, nổ liên tục', hard: 'Rộng, khó hơn', sizeNote: 'Đổi cỡ bàn thì xếp lại từ đầu, các bạn thú vẫn còn.',
    sound: 'Âm thanh', all: 'Đủ', noVoice: 'Không giọng hô', off: 'Tắt', music: 'Nhạc nền', on: 'Bật', vibrate: 'Rung',
    effects: 'Hiệu ứng nổ', big: 'Mạnh', gentle: 'Dịu, không chớp',
    rest: 'Nhắc nghỉ mắt', none: 'Không', min15: '15 phút', min30: '30 phút', restNote: 'Hết giờ, các bạn thú đi ngủ. Muốn chơi tiếp thì bố mẹ giữ ổ khóa 2 giây.',
    sleep: 'Các bạn thú buồn ngủ rồi. Mình nghỉ mắt một chút nhé! Bố mẹ giữ ổ khóa 2 giây để chơi tiếp.',
    how: 'Cách chơi',
    howText: '•  Kéo khối ở dưới thả vào bàn.\n•  Lấp đầy một hàng ngang hoặc một cột dọc thì cả hàng nổ. Ô sáng vàng là ô cuối cùng còn thiếu.\n•  Mỗi hàng nổ được một ngôi sao. Đủ sao thì chạm vào trứng để nở ra một bạn thú.\n•  Nổ liền nhau thì được COMBO, nổ to hơn.\n•  Không có thua: hết chỗ đặt thì bàn tự dọn sạch.',
    privacy: 'Quyền riêng tư',
    privacyText: 'Pop Pop! không thu thập và không gửi đi bất cứ thông tin nào. Không quảng cáo, không mua hàng, không tài khoản.\n\nBàn đang chơi, các bạn thú, cài đặt và tối đa 10 dòng lỗi gần nhất chỉ lưu trên máy này.',
    webNote: 'Bản web này đặt trên GitHub Pages; GitHub có thể ghi địa chỉ IP của người truy cập.',
    feedback: 'Góp ý, báo lỗi', copy: 'Chép thông tin lỗi', copied: 'Đã chép, dán vào tin nhắn báo lỗi', noErrors: 'Chưa ghi nhận lỗi nào',
    reset: 'Chơi lại từ đầu', resetAsk: 'Chạm lần nữa để xóa hết bạn thú', resetDone: 'Đã xóa, bắt đầu lại', done: 'Xong', version: 'Bản',
};
const EN: typeof VI = {
    hold: 'Parents: hold for 1 second', title: 'For parents',
    size: 'Board size', easy: 'Easy, lots of pops', hard: 'Bigger and harder', sizeNote: 'Changing the size starts a new board. Animals are kept.',
    sound: 'Sound', all: 'All', noVoice: 'No voice', off: 'Off', music: 'Music', on: 'On', vibrate: 'Vibration',
    effects: 'Blast effects', big: 'Big', gentle: 'Gentle, no flash',
    rest: 'Break reminder', none: 'None', min15: '15 min', min30: '30 min', restNote: 'When time is up the animals fall asleep. A parent holds the lock for 2 seconds to continue.',
    sleep: 'The animals are sleepy. Time to rest your eyes! Parents: hold the lock for 2 seconds to keep playing.',
    how: 'How to play',
    howText: '•  Drag the blocks onto the board.\n•  Fill a whole row or column to blow it up. A glowing square is the last one missing.\n•  Every line gives a star. Collect enough stars, then tap the egg to hatch an animal.\n•  Blast again quickly for a bigger COMBO.\n•  You cannot lose: when nothing fits, the board clears itself.',
    privacy: 'Privacy',
    privacyText: 'Pop Pop! does not collect or send any information. No ads, no purchases, no accounts.\n\nYour board, animals, settings and up to 10 recent error lines are stored only on this device.',
    webNote: 'This web version is hosted on GitHub Pages; GitHub may log visitor IP addresses.',
    feedback: 'Feedback', copy: 'Copy error details', copied: 'Copied. Paste it into your message', noErrors: 'No errors recorded',
    reset: 'Start over', resetAsk: 'Tap again to delete all animals', resetDone: 'Done, starting fresh', done: 'Done', version: 'Version',
};
const forced = sys.isBrowser ? /[?&]lang=(\w+)/.exec(location.search)?.[1] : '';
export const T = (forced || sys.language) === 'vi' ? VI : EN;
