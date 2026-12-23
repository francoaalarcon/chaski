// Textos del proceso principal (bandeja y confirmaciones), según el idioma de Windows. Clave: el texto en inglés.
const LANGS = ['es', 'pt', 'hi', 'id', 'ar', 'ru'];
export const STRINGS = {
  Connected: ['Conectado', 'Conectado', 'कनेक्टेड', 'Terhubung', 'متصل', 'Подключено'],
  'Connecting…': ['Conectando…', 'Conectando…', 'कनेक्ट हो रहा है…', 'Menghubungkan…', 'جارٍ الاتصال…', 'Подключение…'],
  'Reconnecting…': ['Reconectando…', 'Reconectando…', 'फिर से कनेक्ट हो रहा है…', 'Menghubungkan ulang…', 'جارٍ إعادة الاتصال…', 'Переподключение…'],
  'Waiting to link': ['Esperando vincular', 'Aguardando vinculação', 'लिंक होने की प्रतीक्षा', 'Menunggu ditautkan', 'بانتظار الربط', 'Ожидание привязки'],
  'Another bridge is open': ['Otro puente abierto', 'Outra ponte aberta', 'दूसरा ब्रिज खुला है', 'Jembatan lain terbuka', 'يوجد جسر آخر مفتوح', 'Открыт другой мост'],
  'Session closed': ['Sesión cerrada', 'Sessão encerrada', 'सत्र बंद', 'Sesi ditutup', 'أُغلقت الجلسة', 'Сеанс закрыт'],
  'Starting…': ['Iniciando…', 'Iniciando…', 'शुरू हो रहा है…', 'Memulai…', 'جارٍ البدء…', 'Запуск…'],
  'Open panel': ['Abrir panel', 'Abrir painel', 'पैनल खोलें', 'Buka panel', 'فتح اللوحة', 'Открыть панель'],
  'Open data folder': ['Abrir carpeta de datos', 'Abrir pasta de dados', 'डेटा फ़ोल्डर खोलें', 'Buka folder data', 'فتح مجلد البيانات', 'Открыть папку данных'],
  'Start with Windows': ['Iniciar con Windows', 'Iniciar com o Windows', 'Windows के साथ शुरू करें', 'Mulai bersama Windows', 'التشغيل مع Windows', 'Запускать вместе с Windows'],
  Quit: ['Salir', 'Sair', 'बंद करें', 'Keluar', 'إنهاء', 'Выход'],
  'Delete old messages': ['Borrar mensajes antiguos', 'Apagar mensagens antigas', 'पुराने संदेश हटाएँ', 'Hapus pesan lama', 'حذف الرسائل القديمة', 'Удалить старые сообщения'],
  'Delete old messages?': ['¿Borrar mensajes antiguos?', 'Apagar mensagens antigas?', 'पुराने संदेश हटाएँ?', 'Hapus pesan lama?', 'حذف الرسائل القديمة؟', 'Удалить старые сообщения?'],
  '{n} messages older than {days} days and their files will be deleted. It cannot be undone.': [
    'Se borrarán {n} mensajes de más de {days} días y sus archivos. No se puede deshacer.',
    '{n} mensagens com mais de {days} dias e seus arquivos serão apagados. Não é possível desfazer.',
    '{days} दिन से पुराने {n} संदेश और उनकी फ़ाइलें हटा दी जाएँगी। इसे वापस नहीं किया जा सकता।',
    '{n} pesan yang lebih lama dari {days} hari beserta berkasnya akan dihapus. Tidak dapat dibatalkan.',
    'سيتم حذف {n} من الرسائل الأقدم من {days} يومًا وملفاتها. لا يمكن التراجع.',
    'Будет удалено сообщений старше {days} дней: {n}, вместе с файлами. Отменить нельзя.'],
  Cancel: ['Cancelar', 'Cancelar', 'रद्द करें', 'Batal', 'إلغاء', 'Отмена'],
  'Delete everything': ['Borrar todo', 'Apagar tudo', 'सब कुछ हटाएँ', 'Hapus semuanya', 'حذف كل شيء', 'Удалить всё'],
  'Delete all Chaski data?': ['¿Borrar todos los datos de Chaski?', 'Apagar todos os dados do Chaski?', 'Chaski का सारा डेटा हटाएँ?', 'Hapus semua data Chaski?', 'حذف كل بيانات Chaski؟', 'Удалить все данные Chaski?'],
  'This deletes the messages and files saved in {dir}, the linked session and your settings. It cannot be undone. Chats on your phone are not affected.': [
    'Se borran los mensajes y archivos guardados en {dir}, la sesión vinculada y los ajustes. No se puede deshacer. Tus chats en el celular no cambian.',
    'Isto apaga as mensagens e os arquivos salvos em {dir}, a sessão vinculada e as configurações. Não é possível desfazer. As conversas no celular não são afetadas.',
    'इससे {dir} में सहेजे गए संदेश और फ़ाइलें, जुड़ा हुआ सत्र और आपकी सेटिंग्स हट जाएँगी। इसे वापस नहीं किया जा सकता। आपके फ़ोन की चैट पर कोई असर नहीं होगा।',
    'Ini menghapus pesan dan berkas yang disimpan di {dir}, sesi tertaut, dan pengaturan Anda. Tidak dapat dibatalkan. Chat di ponsel Anda tidak terpengaruh.',
    'سيؤدي هذا إلى حذف الرسائل والملفات المحفوظة في {dir} والجلسة المرتبطة وإعداداتك. لا يمكن التراجع. لن تتأثر المحادثات على هاتفك.',
    'Будут удалены сообщения и файлы в {dir}, привязанный сеанс и настройки. Это действие нельзя отменить. Чаты на телефоне не изменятся.'],
  'Could not delete everything. Quit Chaski and check the data folder.': ['No se pudo borrar todo. Cierra Chaski y revisa la carpeta de datos.', 'Não foi possível apagar tudo. Feche o Chaski e verifique a pasta de dados.',
    'सब कुछ हटाया नहीं जा सका। Chaski बंद करें और डेटा फ़ोल्डर जाँचें।', 'Tidak dapat menghapus semuanya. Tutup Chaski dan periksa folder data.', 'تعذر حذف كل شيء. أغلق Chaski وتحقق من مجلد البيانات.', 'Не удалось удалить всё. Закройте Chaski и проверьте папку данных.'],
};
export const translate = (locale, en, vars = {}) => {
  const i = LANGS.indexOf(String(locale).split('-')[0]);
  return (STRINGS[en]?.[i] || en).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
};
