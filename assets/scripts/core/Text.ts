import { sys } from 'cc';

const VI = {
    hold: 'Bố mẹ giữ nút này 1 giây nhé', title: 'Dành cho bố mẹ',
    size: 'Kiểu chơi', easy: 'Dễ, nổ hoài', hard: 'Tính điểm', gems: 'Điểm, đá quý', sizeNote: 'Mỗi kiểu chơi nhớ ván riêng, đổi qua đổi lại không mất.',
    level: 'Màn', levels: 'Chọn màn', adventure: 'Đi màn', next: 'Tiếp nào!', map: 'Chọn màn',
    sound: 'Âm thanh', all: 'Đủ', noVoice: 'Không giọng hô', off: 'Tắt', music: 'Nhạc nền', on: 'Bật', vibrate: 'Rung',
    effects: 'Hiệu ứng nổ', big: 'Mạnh', gentle: 'Dịu, không chớp',
    rest: 'Nhắc nghỉ mắt', none: 'Không', min15: '15 phút', min30: '30 phút', restNote: 'Hết giờ, các bạn thú đi ngủ. Muốn chơi tiếp thì bố mẹ giữ ổ khóa 2 giây.',
    sleep: 'Các bạn thú buồn ngủ rồi. Mình nghỉ mắt một chút nhé! Bố mẹ giữ ổ khóa 2 giây để chơi tiếp.',
    how: 'Cách chơi',
    howText: '•  Kéo khối ở dưới thả vào bàn.\n•  Lấp đầy một hàng ngang hoặc một cột dọc thì cả hàng nổ. Ô sáng vàng là ô cuối cùng còn thiếu.\n•  Mỗi hàng nổ được một ngôi sao. Đủ sao thì chạm vào trứng để nở ra một bạn thú.\n•  Nổ liền nhau thì được COMBO, nổ to hơn.\n•  Bàn 6×6 không có thua: hết chỗ đặt thì bàn tự dọn sạch.\n•  Bàn 8×8 tính điểm và lưu kỷ lục. Nổ nhiều hàng một lúc hoặc giữ COMBO thì được nhiều điểm hơn. Hết chỗ đặt là hết ván, mỗi ván được chơi tiếp một lần.\n•  Đi màn có 24 màn. Có màn cần đủ điểm, có màn cần gom đủ đá quý trong các hàng. Hết chỗ đặt thì được chơi tiếp một lần (bớt một sao), lần nữa thì chơi lại màn đó.',
    privacy: 'Quyền riêng tư',
    privacyText: 'Pop Pop! không thu thập và không gửi đi bất cứ thông tin nào. Không quảng cáo, không mua hàng, không tài khoản.\n\nBàn đang chơi, điểm, các màn đã qua, các bạn thú, cài đặt và tối đa 10 dòng lỗi gần nhất chỉ lưu trên máy này.',
    webNote: 'Bản web này đặt trên GitHub Pages; GitHub có thể ghi địa chỉ IP của người truy cập.',
    feedback: 'Góp ý, báo lỗi', copy: 'Chép thông tin lỗi', copied: 'Đã chép, dán vào tin nhắn báo lỗi', noErrors: 'Chưa ghi nhận lỗi nào',
    reset: 'Chơi lại từ đầu', resetAsk: 'Chạm lần nữa để xóa bạn thú, kỷ lục và các màn', resetDone: 'Đã xóa, bắt đầu lại', done: 'Xong', version: 'Bản',
    score: 'Điểm', roundOver: 'Hết chỗ rồi!', newBest: 'Kỷ lục mới!', goOn: 'Chơi tiếp', goOnNote: 'Dọn sạch bàn, giữ điểm, 1 lần mỗi ván', newGame: 'Ván mới',
    goOnLevel: 'Dọn bàn, bớt 1 sao, 1 lần mỗi màn', retry: 'Chơi lại màn',
};
const EN: typeof VI = {
    hold: 'Parents: hold for 1 second', title: 'For parents',
    size: 'Game mode', easy: 'Easy, non-stop', hard: 'With a score', gems: 'Points, gems', sizeNote: 'Each mode keeps its own game, so switching loses nothing.',
    level: 'Level', levels: 'Levels', adventure: 'Levels', next: 'Next!', map: 'Levels',
    sound: 'Sound', all: 'All', noVoice: 'No voice', off: 'Off', music: 'Music', on: 'On', vibrate: 'Vibration',
    effects: 'Blast effects', big: 'Big', gentle: 'Gentle, no flash',
    rest: 'Break reminder', none: 'None', min15: '15 min', min30: '30 min', restNote: 'When time is up the animals fall asleep. A parent holds the lock for 2 seconds to continue.',
    sleep: 'The animals are sleepy. Time to rest your eyes! Parents: hold the lock for 2 seconds to keep playing.',
    how: 'How to play',
    howText: '•  Drag the blocks onto the board.\n•  Fill a whole row or column to blow it up. A glowing square is the last one missing.\n•  Every line gives a star. Collect enough stars, then tap the egg to hatch an animal.\n•  Blast again quickly for a bigger COMBO.\n•  On the 6×6 board you cannot lose: when nothing fits, the board clears itself.\n•  The 8×8 board keeps score and remembers your best. Several lines at once and COMBOs are worth more. When nothing fits, the game is over, with one continue per game.\n•  The adventure has 24 levels. Some ask for a score, the others for gems hidden in the lines. When nothing fits you may continue once, for one star less. The next time, the level starts again.',
    privacy: 'Privacy',
    privacyText: 'Pop Pop! does not collect or send any information. No ads, no purchases, no accounts.\n\nYour board, score, levels, animals, settings and up to 10 recent error lines are stored only on this device.',
    webNote: 'This web version is hosted on GitHub Pages; GitHub may log visitor IP addresses.',
    feedback: 'Feedback', copy: 'Copy error details', copied: 'Copied. Paste it into your message', noErrors: 'No errors recorded',
    reset: 'Start over', resetAsk: 'Tap again to delete animals, best score and levels', resetDone: 'Done, starting fresh', done: 'Done', version: 'Version',
    score: 'Score', roundOver: 'No more room!', newBest: 'New best!', goOn: 'Continue', goOnNote: 'Clears the board, once per game', newGame: 'New game',
    goOnLevel: 'Clears the board, one star less, once', retry: 'Retry level',
};
const forced = sys.isBrowser ? /[?&]lang=(\w+)/.exec(location.search)?.[1] : '';
export const T = (forced || sys.language) === 'vi' ? VI : EN;
/** 12.500 in Vietnamese, 12,500 in English. */
export const formatNumber = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, T === VI ? '.' : ',');
