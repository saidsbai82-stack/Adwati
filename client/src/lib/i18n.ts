// App language: Arabic (default, RTL) + English / Spanish / French (LTR).
//
// The UI source strings are Arabic. For the other languages a dictionary
// translates every visible Arabic phrase in the rendered DOM (text nodes +
// aria-label / placeholder / title / alt), and a MutationObserver keeps
// translating screens, dialogs and toasts as they appear. Originals are
// remembered so switching back to Arabic restores the exact source text.
// User content is never translated: document bodies (.doc-body), editable
// areas, inputs/textareas and anything marked data-no-i18n are skipped.

export type Lang = "ar" | "en" | "es" | "fr";

export const LANGUAGES: { id: Lang; label: string; sub: string }[] = [
  { id: "ar", label: "العربية", sub: "Arabic" },
  { id: "en", label: "English", sub: "الإنجليزية" },
  { id: "es", label: "Español", sub: "الإسبانية" },
  { id: "fr", label: "Français", sub: "الفرنسية" },
];

export const isLang = (v: unknown): v is Lang =>
  v === "ar" || v === "en" || v === "es" || v === "fr";

// Arabic phrase -> [English, Spanish, French]. Longest phrases win, so full
// sentences are matched before their fragments; fragments cover dynamic
// text split by numbers / file names (e.g. "تمت استعادة 5 ملف إلى «ملفاتي»").
const DICT: Record<string, [string, string, string]> = {
  // ------------------------------------------------------------ brand / nav
  "أدواتي": ["My Tools", "Mis herramientas", "Mes outils"],
  "صندوق الأدوات المتكامل": [
    "The complete toolbox",
    "La caja de herramientas completa",
    "La boîte à outils complète",
  ],
  "أدواتي — صندوق الأدوات المتكامل": [
    "My Tools — The complete toolbox",
    "Mis herramientas — La caja de herramientas completa",
    "Mes outils — La boîte à outils complète",
  ],
  "أدواتي • مستكشف الملفات": [
    "My Tools • File explorer",
    "Mis herramientas • Explorador de archivos",
    "Mes outils • Explorateur de fichiers",
  ],
  "التنقل الرئيسي": ["Main navigation", "Navegación principal", "Navigation principale"],
  "الرئيسية": ["Home", "Inicio", "Accueil"],
  "الملفات": ["Files", "Archivos", "Fichiers"],
  "الأدوات": ["Tools", "Herramientas", "Outils"],
  "المفضلة": ["Favorites", "Favoritos", "Favoris"],
  "الإعدادات": ["Settings", "Ajustes", "Réglages"],
  "رجوع": ["Back", "Atrás", "Retour"],
  "إغلاق": ["Close", "Cerrar", "Fermer"],
  "إلغاء": ["Cancel", "Cancelar", "Annuler"],
  "حفظ": ["Save", "Guardar", "Enregistrer"],
  "حذف": ["Delete", "Eliminar", "Supprimer"],
  "فتح": ["Open", "Abrir", "Ouvrir"],
  "تنزيل": ["Download", "Descargar", "Télécharger"],
  "مشاركة": ["Share", "Compartir", "Partager"],
  "نسخ": ["Copy", "Copiar", "Copier"],
  "تحديث": ["Refresh", "Actualizar", "Actualiser"],
  "مساعدة": ["Help", "Ayuda", "Aide"],
  "خيارات": ["Options", "Opciones", "Options"],
  "جديد": ["New", "Nuevo", "Nouveau"],
  "الكل": ["All", "Todo", "Tout"],
  "المزيد": ["More", "Más", "Plus"],
  "عرض الكل": ["View all", "Ver todo", "Tout afficher"],
  "عرض": ["View", "Ver", "Afficher"],
  "معاينة": ["Preview", "Vista previa", "Aperçu"],
  "جارٍ العمل…": ["Working…", "Trabajando…", "En cours…"],
  "التقدم": ["Progress", "Progreso", "Progression"],
  "النتيجة": ["Result", "Resultado", "Résultat"],
  "جاهز!": ["Ready!", "¡Listo!", "Prêt !"],
  "محفوظ في «ملفاتي» — اضغط للعرض": [
    "Saved in «My files» — tap to view",
    "Guardado en «Mis archivos» — toca para ver",
    "Enregistré dans «Mes fichiers» — touchez pour afficher",
  ],
  "،": [",", ",", ","],
  "٪": ["%", "%", "%"],
  "أ": ["A", "A", "A"],

  // ------------------------------------------------------------ home
  "أهلاً بك في أدواتي": [
    "Welcome to My Tools",
    "Bienvenido a Mis herramientas",
    "Bienvenue dans Mes outils",
  ],
  "تغيير لغة التطبيق": [
    "Change app language",
    "Cambiar el idioma de la app",
    "Changer la langue de l'application",
  ],
  "الإشعارات": ["Notifications", "Notificaciones", "Notifications"],
  "ابحث عن أداة أو ملف...": [
    "Search for a tool or file...",
    "Busca una herramienta o archivo...",
    "Rechercher un outil ou un fichier...",
  ],
  "ابحث عن أداة أو ملف": [
    "Search for a tool or file",
    "Busca una herramienta o archivo",
    "Rechercher un outil ou un fichier",
  ],
  "افتح أي ملف من الجهاز": [
    "Open any file from the device",
    "Abre cualquier archivo del dispositivo",
    "Ouvrir un fichier de l'appareil",
  ],
  "بحث صوتي": ["Voice search", "Búsqueda por voz", "Recherche vocale"],
  "مسح البحث": ["Clear search", "Borrar búsqueda", "Effacer la recherche"],
  "اختر ملفًا لفتحه": ["Choose a file to open", "Elige un archivo para abrir", "Choisir un fichier à ouvrir"],
  "البحث الصوتي غير متاح في هذا المتصفح": [
    "Voice search is not available in this browser",
    "La búsqueda por voz no está disponible en este navegador",
    "La recherche vocale n'est pas disponible dans ce navigateur",
  ],
  "تعذّر البحث الصوتي. جرّب الكتابة.": [
    "Voice search failed. Try typing.",
    "La búsqueda por voz falló. Prueba a escribir.",
    "La recherche vocale a échoué. Essayez d'écrire.",
  ],
  "نتائج البحث": ["Search results", "Resultados de búsqueda", "Résultats de recherche"],
  "لا نتائج. جرّب كلمة أخرى.": [
    "No results. Try another word.",
    "Sin resultados. Prueba otra palabra.",
    "Aucun résultat. Essayez un autre mot.",
  ],
  "ملفاتي الأخيرة": ["My recent files", "Mis archivos recientes", "Mes fichiers récents"],
  "لا ملفات بعد. كل ما تحوّله أو تمسحه أو تحرّره سيظهر هنا ويُحفظ على جهازك.": [
    "No files yet. Everything you convert, scan or edit will appear here and be saved on your device.",
    "Aún no hay archivos. Todo lo que conviertas, escanees o edites aparecerá aquí y se guardará en tu dispositivo.",
    "Aucun fichier pour le moment. Tout ce que vous convertissez, scannez ou modifiez apparaîtra ici et sera enregistré sur votre appareil.",
  ],
  "ماسح المستندات": ["Document scanner", "Escáner de documentos", "Scanner de documents"],
  "قارئ رمز QR": ["QR code reader", "Lector de códigos QR", "Lecteur de code QR"],
  "أدوات PDF": ["PDF tools", "Herramientas PDF", "Outils PDF"],
  "محول الملفات": ["File converter", "Conversor de archivos", "Convertisseur de fichiers"],
  "تحويل الصور": ["Convert images", "Convertir imágenes", "Convertir des images"],
  "ضاغط الصور": ["Image compressor", "Compresor de imágenes", "Compresseur d'images"],
  "دمج الملفات": ["Merge files", "Combinar archivos", "Fusionner des fichiers"],
  "استخراج النص (OCR)": ["Extract text (OCR)", "Extraer texto (OCR)", "Extraire le texte (OCR)"],

  // -------------------------------------------------- device contents
  "محتويات الجهاز": ["Device contents", "Contenido del dispositivo", "Contenu de l'appareil"],
  "محتويات الجهاز:": ["Device contents:", "Contenido del dispositivo:", "Contenu de l'appareil :"],
  "محتويات الجهاز: اعرض ملفات هاتفك وإحصائياتها": [
    "Device contents: view your phone files and their statistics",
    "Contenido del dispositivo: muestra los archivos de tu teléfono y sus estadísticas",
    "Contenu de l'appareil : affichez les fichiers de votre téléphone et leurs statistiques",
  ],
  "اعرض ملفات هاتفك وإحصائياتها — اختر مجلدًا للبدء": [
    "View your phone files and their statistics — choose a folder to start",
    "Muestra los archivos de tu teléfono y sus estadísticas — elige una carpeta para empezar",
    "Affichez les fichiers de votre téléphone et leurs statistiques — choisissez un dossier pour commencer",
  ],
  "اعرض ملفات هاتفك وإحصائياتها — من «الملفات»": [
    "View your phone files and their statistics — from «Files»",
    "Muestra los archivos de tu teléfono y sus estadísticas — desde «Archivos»",
    "Affichez les fichiers de votre téléphone et leurs statistiques — depuis «Fichiers»",
  ],
  "اعرض ملفات جهازك وإحصائياتها هنا": [
    "View your device files and their statistics here",
    "Muestra aquí los archivos de tu dispositivo y sus estadísticas",
    "Affichez ici les fichiers de votre appareil et leurs statistiques",
  ],
  "عرض محتويات الجهاز": [
    "View device contents",
    "Ver el contenido del dispositivo",
    "Afficher le contenu de l'appareil",
  ],
  "ملفات هاتفك كلها في «محتويات الجهاز» أعلاه.": [
    "All your phone files are in «Device contents» above.",
    "Todos los archivos de tu teléfono están en «Contenido del dispositivo», arriba.",
    "Tous les fichiers de votre téléphone sont dans «Contenu de l'appareil» ci-dessus.",
  ],
  "المتصفح لا يستطيع قراءة هاتفك كله وحده؛ يحتاج إذنك واختيارك للمجلدات. اختر أكبر مجلد يسمح به جهازك (التخزين الداخلي إن أمكن)، أو أضف المجلدات واحدًا واحدًا: التنزيلات، المستندات، DCIM، الصور، واتساب… وستظهر محتوياتها وإحصائياتها هنا مباشرة. لا يُرفع أي ملف إلى الإنترنت.": [
    "The browser cannot read your whole phone on its own; it needs your permission and your folder choices. Choose the largest folder your device allows (internal storage if possible), or add folders one by one: Downloads, Documents, DCIM, Pictures, WhatsApp… and their contents and statistics will appear here directly. No file is uploaded to the internet.",
    "El navegador no puede leer todo tu teléfono por sí solo; necesita tu permiso y que elijas las carpetas. Elige la carpeta más grande que permita tu dispositivo (almacenamiento interno si es posible), o añade carpetas una a una: Descargas, Documentos, DCIM, Imágenes, WhatsApp… y su contenido y estadísticas aparecerán aquí directamente. Ningún archivo se sube a internet.",
    "Le navigateur ne peut pas lire tout votre téléphone tout seul ; il a besoin de votre autorisation et de votre choix de dossiers. Choisissez le plus grand dossier autorisé par votre appareil (le stockage interne si possible), ou ajoutez les dossiers un par un : Téléchargements, Documents, DCIM, Images, WhatsApp… et leur contenu et leurs statistiques apparaîtront ici directement. Aucun fichier n'est envoyé sur internet.",
  ],
  "على الهاتف: «اختيار مجلد كامل» يعرض المجلد بمجلداته الفرعية، ويمكنك بعدها إضافة مجلدات أخرى إلى نفس العرض.": [
    "On the phone: «Choose a whole folder» shows the folder with its subfolders, and you can then add more folders to the same view.",
    "En el teléfono: «Elegir una carpeta completa» muestra la carpeta con sus subcarpetas, y luego puedes añadir más carpetas a la misma vista.",
    "Sur le téléphone : «Choisir un dossier complet» affiche le dossier avec ses sous-dossiers, et vous pouvez ensuite ajouter d'autres dossiers à la même vue.",
  ],
  "المتصفح لا يستطيع قراءة هاتفك كله دون إذنك واختيارك للمجلدات، فالعرض يشمل كل ما تختاره. اختر أكبر مجلد يسمح به جهازك، أو أضف المجلدات واحدًا واحدًا (التنزيلات، المستندات، DCIM، الصور، واتساب…) وستظهر محتوياتها وإحصائياتها في هذه الشاشة.": [
    "The browser cannot read your whole phone without your permission and your folder choices, so the view includes everything you choose. Choose the largest folder your device allows, or add folders one by one (Downloads, Documents, DCIM, Pictures, WhatsApp…) and their contents and statistics will appear on this screen.",
    "El navegador no puede leer todo tu teléfono sin tu permiso y sin que elijas las carpetas, así que la vista incluye todo lo que elijas. Elige la carpeta más grande que permita tu dispositivo, o añade carpetas una a una (Descargas, Documentos, DCIM, Imágenes, WhatsApp…) y su contenido y estadísticas aparecerán en esta pantalla.",
    "Le navigateur ne peut pas lire tout votre téléphone sans votre autorisation et votre choix de dossiers, la vue inclut donc tout ce que vous choisissez. Choisissez le plus grand dossier autorisé par votre appareil, ou ajoutez les dossiers un par un (Téléchargements, Documents, DCIM, Images, WhatsApp…) et leur contenu et leurs statistiques apparaîtront sur cet écran.",
  ],
  "المعروض الآن:": ["Now showing:", "Mostrando ahora:", "Affiché maintenant :"],
  "إضافة مجلد من الجهاز": [
    "Add a folder from the device",
    "Añadir una carpeta del dispositivo",
    "Ajouter un dossier de l'appareil",
  ],
  "إضافة ملفات من الجهاز": [
    "Add files from the device",
    "Añadir archivos del dispositivo",
    "Ajouter des fichiers de l'appareil",
  ],
  "إضافة مجلد": ["Add folder", "Añadir carpeta", "Ajouter un dossier"],
  "يُعرض بمجلداته الفرعية كلها": [
    "Shown with all its subfolders",
    "Se muestra con todas sus subcarpetas",
    "Affiché avec tous ses sous-dossiers",
  ],
  "بدء عرض جديد من الصفر": [
    "Start a new view from scratch",
    "Empezar una vista nueva desde cero",
    "Commencer une nouvelle vue depuis zéro",
  ],
  "يستبدل العرض الحالي بمجلد تختاره الآن": [
    "Replaces the current view with a folder you choose now",
    "Sustituye la vista actual por una carpeta que elijas ahora",
    "Remplace la vue actuelle par un dossier que vous choisissez maintenant",
  ],
  "أُضيف إلى العرض: الآن": ["Added to the view: now", "Añadido a la vista: ahora", "Ajouté à la vue : maintenant"],
  "هذا من آخر عرض محفوظ — اختر مجلده مجددًا لفتح الملف": [
    "This is from the last saved view — choose its folder again to open the file",
    "Esto es de la última vista guardada — elige su carpeta otra vez para abrir el archivo",
    "Ceci vient de la dernière vue enregistrée — choisissez à nouveau son dossier pour ouvrir le fichier",
  ],
  "هذه إحصائيات محتويات جهازك كما اخترتها آخر مرة (": [
    "These are the statistics of your device contents as you last chose them (",
    "Estas son las estadísticas del contenido de tu dispositivo tal como lo elegiste la última vez (",
    "Voici les statistiques du contenu de votre appareil telles que vous les avez choisies la dernière fois (",
  ],
  "تحديث العرض": ["Refresh view", "Actualizar vista", "Actualiser la vue"],
  "مسح العرض المحفوظ": ["Clear saved view", "Borrar la vista guardada", "Effacer la vue enregistrée"],
  "يحذف بيانات آخر عرض من داخل التطبيق": [
    "Deletes the last view's data from inside the app",
    "Elimina los datos de la última vista de dentro de la app",
    "Supprime les données de la dernière vue dans l'application",
  ],
  "» ضمن ما اخترته (": ["» in what you chose (", "» en lo que elegiste (", "» dans ce que vous avez choisi ("],
  "). أضف مجلدًا آخر أو ارجع إلى التخزين.": [
    "). Add another folder or go back to storage.",
    "). Añade otra carpeta o vuelve al almacenamiento.",
    "). Ajoutez un autre dossier ou revenez au stockage.",
  ],
  "إحصائيات الجهاز": ["Device statistics", "Estadísticas del dispositivo", "Statistiques de l'appareil"],
  "العرض توقف عند": ["The view stopped at", "La vista se detuvo en", "La vue s'est arrêtée à"],
  "تنظيف ذكي": ["Smart cleanup", "Limpieza inteligente", "Nettoyage intelligent"],
  "ملفات مكررة": ["Duplicate files", "Archivos duplicados", "Fichiers en double"],
  "نسخة زائدة": ["extra copies", "copias de más", "copies en trop"],
  "لا مكررة": ["No duplicates", "Sin duplicados", "Aucun doublon"],
  "يمكن توفير": ["You could save", "Podrías ahorrar", "Vous pourriez économiser"],
  "لا ملفات بنفس الاسم والحجم": [
    "No files with the same name and size",
    "Sin archivos con el mismo nombre y tamaño",
    "Aucun fichier avec le même nom et la même taille",
  ],
  "عرض الملفات الكبيرة:": ["Show large files:", "Mostrar archivos grandes:", "Afficher les fichiers volumineux :"],
  "لا كبيرة": ["No large files", "Sin archivos grandes", "Aucun fichier volumineux"],
  "— اضغط لعرضها": ["— tap to show them", "— toca para mostrarlos", "— touchez pour les afficher"],
  "أمثلة على الملفات المكررة": [
    "Examples of duplicate files",
    "Ejemplos de archivos duplicados",
    "Exemples de fichiers en double",
  ],
  "الإحصائيات تشمل فقط المجلدات التي اخترتها، لأن المتصفح لا يقرأ الهاتف كله دون إذنك. أضف مجلدًا آخر لتقترب الصورة من كل ما في هاتفك.": [
    "The statistics include only the folders you chose, because the browser does not read your whole phone without your permission. Add another folder to get closer to everything on your phone.",
    "Las estadísticas incluyen solo las carpetas que elegiste, porque el navegador no lee todo tu teléfono sin tu permiso. Añade otra carpeta para acercarte a todo lo que hay en tu teléfono.",
    "Les statistiques incluent uniquement les dossiers que vous avez choisis, car le navigateur ne lit pas tout votre téléphone sans votre autorisation. Ajoutez un autre dossier pour vous rapprocher de tout ce qui se trouve sur votre téléphone.",
  ],
  "ملف، اضغط للإحصائيات والأقسام": [
    "files, tap for statistics and sections",
    "archivos, toca para estadísticas y secciones",
    "fichiers, touchez pour les statistiques et les sections",
  ],
  "ملف، اضغط لعرض الأقسام والإحصائيات": [
    "files, tap to view sections and statistics",
    "archivos, toca para ver secciones y estadísticas",
    "fichiers, touchez pour voir les sections et les statistiques",
  ],
  "— الأقسام والإحصائيات": [
    "— sections and statistics",
    "— secciones y estadísticas",
    "— sections et statistiques",
  ],
  "ملف من جهازك — الأقسام والإحصائيات في «الملفات»": [
    "files from your device — sections and statistics in «Files»",
    "archivos de tu dispositivo — secciones y estadísticas en «Archivos»",
    "fichiers de votre appareil — sections et statistiques dans «Fichiers»",
  ],
  "أو اختيار ملفات بعينها": ["Or choose specific files", "O elegir archivos concretos", "Ou choisir des fichiers précis"],
  "على الحاسوب يمكنك أيضًا سحب الملفات وإفلاتها هنا.": [
    "On a computer you can also drag and drop files here.",
    "En el ordenador también puedes arrastrar y soltar archivos aquí.",
    "Sur ordinateur, vous pouvez aussi glisser-déposer des fichiers ici.",
  ],
  "اختيار ملفات من الجهاز": ["Choose files from the device", "Elegir archivos del dispositivo", "Choisir des fichiers de l'appareil"],
  "اختيار مجلد كامل": ["Choose a whole folder", "Elegir una carpeta completa", "Choisir un dossier complet"],
  "اختر مجلدًا من الجهاز": ["Choose a folder from the device", "Elige una carpeta del dispositivo", "Choisissez un dossier de l'appareil"],
  "اختر ملفات من الجهاز": ["Choose files from the device", "Elige archivos del dispositivo", "Choisissez des fichiers de l'appareil"],
  "اختر مجلدًا من الجهاز أولًا": [
    "Choose a folder from the device first",
    "Elige primero una carpeta del dispositivo",
    "Choisissez d'abord un dossier de l'appareil",
  ],
  "المتصفح لا يرى ملفات جهازك حتى تختارها بنفسك. اختر ملفاتك الآن وستُفتح في هذا القسم مباشرة، ولا يُرفع أي ملف إلى الإنترنت.": [
    "The browser cannot see your device files until you choose them yourself. Choose your files now and they will open in this section right away; no file is uploaded to the internet.",
    "El navegador no ve los archivos de tu dispositivo hasta que los eliges tú. Elige tus archivos ahora y se abrirán en esta sección al instante; ningún archivo se sube a internet.",
    "Le navigateur ne voit pas les fichiers de votre appareil tant que vous ne les choisissez pas vous-même. Choisissez vos fichiers maintenant : ils s'ouvriront directement dans cette section, et aucun fichier n'est envoyé sur internet.",
  ],
  "اختر ملفات من الجهاز أولًا لعرض «": [
    "Choose files from the device first to show «",
    "Elige primero archivos del dispositivo para mostrar «",
    "Choisissez d'abord des fichiers de l'appareil pour afficher «",
  ],
  "» هنا. يطلب المتصفح إذنك، ولا يُرفع أي ملف إلى الإنترنت.": [
    "» here. The browser asks your permission, and no file is uploaded to the internet.",
    "» aquí. El navegador pide tu permiso y ningún archivo se sube a internet.",
    "» ici. Le navigateur demande votre autorisation, et aucun fichier n'est envoyé sur internet.",
  ],
  "يُفحص بمجلداته الفرعية كلها": [
    "Scanned with all its subfolders",
    "Se escanea con todas sus subcarpetas",
    "Analysé avec tous ses sous-dossiers",
  ],
  "حدّد عدة ملفات دفعة واحدة من نافذة الجهاز": [
    "Select several files at once from the device picker",
    "Selecciona varios archivos a la vez desde el selector del dispositivo",
    "Sélectionnez plusieurs fichiers à la fois dans le sélecteur de l'appareil",
  ],
  "المتصفح يحتاج اختيارك للمجلدات؛ أضفها واحدًا واحدًا": [
    "The browser needs you to choose the folders; add them one by one",
    "El navegador necesita que elijas las carpetas; añádelas una a una",
    "Le navigateur a besoin que vous choisissiez les dossiers ; ajoutez-les un par un",
  ],
  "لم تختر ملفات من الجهاز بعد.": [
    "You have not chosen any device files yet.",
    "Aún no has elegido archivos del dispositivo.",
    "Vous n'avez pas encore choisi de fichiers de l'appareil.",
  ],
  "الملفات المفحوصة الآن:": ["Files scanned now:", "Archivos escaneados ahora:", "Fichiers analysés maintenant :"],
  "تم فحص": ["Scanned", "Escaneados", "Analysés"],
  "بحجم": ["totaling", "con un tamaño de", "pour un total de"],
  "جارٍ فحص ملفات المجلد…": ["Scanning folder files…", "Escaneando los archivos de la carpeta…", "Analyse des fichiers du dossier…"],
  "اختر مجلدًا أولًا ليتحدّث العرض": [
    "Choose a folder first so the view can refresh",
    "Elige primero una carpeta para actualizar la vista",
    "Choisissez d'abord un dossier pour actualiser l'affichage",
  ],
  "ملف، فالأرقام جزئية.": ["files, so the numbers are partial.", "archivos, así que las cifras son parciales.", "fichiers, les chiffres sont donc partiels."],
  "). العدّادات حقيقية، ولفتح الملفات اختر مجلداتها مجددًا.": [
    "). The counters are real; to open the files, choose their folders again.",
    "). Los contadores son reales; para abrir los archivos, elige de nuevo sus carpetas.",
    "). Les compteurs sont réels ; pour ouvrir les fichiers, choisissez à nouveau leurs dossiers.",
  ],
  "هذه آخر ملفات اخترتها من الجهاز (": [
    "These are the last files you chose from the device (",
    "Estos son los últimos archivos que elegiste del dispositivo (",
    "Voici les derniers fichiers que vous avez choisis sur l'appareil (",
  ],
  ")، محفوظة داخل التطبيق للعرض السريع.": [
    "), saved inside the app for quick viewing.",
    "), guardados en la app para verlos rápidamente.",
    "), enregistrés dans l'application pour un affichage rapide.",
  ],
  "لم تُحفظ": ["Not saved:", "No se guardaron:", "Non enregistrés :"],
  "من الملفات الكبيرة.": ["of the large files.", "de los archivos grandes.", "des fichiers volumineux."],
  "المجلد الأخير": ["Last folder", "Última carpeta", "Dernier dossier"],
  "اضغط للفتح من جديد": ["Tap to reopen", "Toca para reabrir", "Touchez pour rouvrir"],
  "فتح المجلد الأخير:": ["Open the last folder:", "Abrir la última carpeta:", "Ouvrir le dernier dossier :"],
  "نسيان المجلد الأخير": ["Forget the last folder", "Olvidar la última carpeta", "Oublier le dernier dossier"],
  "تعذّرت قراءة هذا المجلد. ربما تغيّر مكانه أو سُحب الإذن — اختره من جديد.": [
    "This folder could not be read. It may have moved or permission was withdrawn — choose it again.",
    "No se pudo leer esta carpeta. Puede haberse movido o haberse retirado el permiso — elígela de nuevo.",
    "Ce dossier n'a pas pu être lu. Il a peut-être été déplacé ou l'autorisation a été retirée — choisissez-le à nouveau.",
  ],
  "لم يُمنح الإذن لفتح المجلد الأخير. اختر المجلد من جديد.": [
    "Permission to open the last folder was not granted. Choose the folder again.",
    "No se concedió permiso para abrir la última carpeta. Elige la carpeta de nuevo.",
    "L'autorisation d'ouvrir le dernier dossier n'a pas été accordée. Choisissez le dossier à nouveau.",
  ],

  // -------------------------------------------------- explorer / categories
  "مستكشف الملفات": ["File explorer", "Explorador de archivos", "Explorateur de fichiers"],
  "بطاقة مساحة التخزين": ["Storage space card", "Tarjeta de espacio de almacenamiento", "Carte d'espace de stockage"],
  "سعة التخزين الداخلية": ["Internal storage capacity", "Capacidad de almacenamiento interno", "Capacité du stockage interne"],
  "اختر ملفات من جهازك لعرضها": [
    "Choose files from your device to view them",
    "Elige archivos de tu dispositivo para verlos",
    "Choisissez des fichiers de votre appareil pour les afficher",
  ],
  "تظهر الأحجام والنسب من ملفاتك الحقيقية بعد الاختيار": [
    "Sizes and percentages from your real files appear after choosing",
    "Los tamaños y porcentajes de tus archivos reales aparecen tras elegirlos",
    "Les tailles et pourcentages de vos fichiers réels s'affichent après la sélection",
  ],
  "لا أحجام بعد في ما اخترته": [
    "No sizes yet in what you chose",
    "Aún no hay tamaños en lo que elegiste",
    "Aucune taille pour le moment dans votre sélection",
  ],
  "إدارة التخزين": ["Manage storage", "Gestionar almacenamiento", "Gérer le stockage"],
  "الأقسام الرئيسية": ["Main sections", "Secciones principales", "Sections principales"],
  "المزيد من الأقسام": ["More sections", "Más secciones", "Plus de sections"],
  "أقل من الأقسام": ["Fewer sections", "Menos secciones", "Moins de sections"],
  "الصور": ["Images", "Imágenes", "Images"],
  "الفيديوهات": ["Videos", "Vídeos", "Vidéos"],
  "الملفات الصوتية": ["Audio files", "Archivos de audio", "Fichiers audio"],
  "الصوتيات": ["Audio", "Audio", "Audio"],
  "المستندات": ["Documents", "Documentos", "Documents"],
  "ملفات PDF": ["PDF files", "Archivos PDF", "Fichiers PDF"],
  "الملفات المضغوطة": ["Compressed files", "Archivos comprimidos", "Fichiers compressés"],
  "ملفات مضغوطة": ["Compressed files", "Archivos comprimidos", "Fichiers compressés"],
  "التطبيقات APK": ["APK apps", "Aplicaciones APK", "Applications APK"],
  "التنزيلات": ["Downloads", "Descargas", "Téléchargements"],
  "الملفات الحديثة": ["Recent files", "Archivos recientes", "Fichiers récents"],
  "لقطات الشاشة": ["Screenshots", "Capturas de pantalla", "Captures d'écran"],
  "الكاميرا": ["Camera", "Cámara", "Appareil photo"],
  "المسجل": ["Recorder", "Grabadora", "Magnétophone"],
  "فيسبوك": ["Facebook", "Facebook", "Facebook"],
  "إنستغرام": ["Instagram", "Instagram", "Instagram"],
  "تيليغرام": ["Telegram", "Telegram", "Telegram"],
  "تنزيلات": ["downloads", "descargas", "téléchargements"],
  "لقطات": ["screenshots", "capturas", "captures"],
  "مسجل": ["recorder", "grabadora", "magnétophone"],
  "صورة": ["image", "imagen", "image"],
  "فيديو": ["video", "vídeo", "vidéo"],
  "مستند": ["document", "documento", "document"],
  "أرشيف": ["archive", "archivo comprimido", "archive"],
  "تطبيق": ["app", "aplicación", "application"],
  "لقطة": ["screenshot", "captura", "capture"],
  "تسجيل": ["recording", "grabación", "enregistrement"],
  "تصفح المجلدات": ["Browse folders", "Explorar carpetas", "Parcourir les dossiers"],
  "التخزين الداخلي (Internal Storage)": [
    "Internal Storage",
    "Almacenamiento interno (Internal Storage)",
    "Stockage interne (Internal Storage)",
  ],
  "التخزين الداخلي": ["Internal storage", "Almacenamiento interno", "Stockage interne"],
  "مسار التنقل": ["Breadcrumb", "Ruta de navegación", "Fil d'Ariane"],
  "الانتقال إلى": ["Go to", "Ir a", "Aller à"],
  "فرز حسب:": ["Sort by:", "Ordenar por:", "Trier par :"],
  "فرز حسب": ["Sort by", "Ordenar por", "Trier par"],
  "خيارات الترتيب": ["Sort options", "Opciones de orden", "Options de tri"],
  "التاريخ": ["Date", "Fecha", "Date"],
  "الاسم": ["Name", "Nombre", "Nom"],
  "الحجم": ["Size", "Tamaño", "Taille"],
  "أحدث": ["Newest", "Más reciente", "Plus récent"],
  "ملفات كبيرة": ["Large files", "Archivos grandes", "Fichiers volumineux"],
  "المجلدات": ["Folders", "Carpetas", "Dossiers"],
  "المجلدات والملفات": ["Folders and files", "Carpetas y archivos", "Dossiers et fichiers"],
  "رجوع إلى التخزين": ["Back to storage", "Volver al almacenamiento", "Retour au stockage"],
  "ابحث بالاسم في كل الملفات...": [
    "Search by name in all files...",
    "Busca por nombre en todos los archivos...",
    "Rechercher par nom dans tous les fichiers...",
  ],
  "ابحث بالاسم في كل الملفات": [
    "Search by name in all files",
    "Busca por nombre en todos los archivos",
    "Rechercher par nom dans tous les fichiers",
  ],
  "بحث في الملفات": ["Search files", "Buscar archivos", "Rechercher des fichiers"],
  "لا ملفات مطابقة لهذا البحث.": [
    "No files match this search.",
    "Ningún archivo coincide con esta búsqueda.",
    "Aucun fichier ne correspond à cette recherche.",
  ],
  "لا مفضلة بعد. افتح قائمة أي ملف واضغط «إضافة إلى المفضلة».": [
    "No favorites yet. Open any file's menu and tap «Add to favorites».",
    "Aún no hay favoritos. Abre el menú de un archivo y toca «Añadir a favoritos».",
    "Aucun favori pour le moment. Ouvrez le menu d'un fichier et touchez «Ajouter aux favoris».",
  ],
  "لا ملفات في «": ["No files in «", "No hay archivos en «", "Aucun fichier dans «"],
  "لا ملفات أكبر من": ["No files larger than", "No hay archivos mayores de", "Aucun fichier plus grand que"],
  "هنا.": ["here.", "aquí.", "ici."],
  "هذا المجلد فارغ.": ["This folder is empty.", "Esta carpeta está vacía.", "Ce dossier est vide."],
  "لا مجلدات فرعية هنا.": ["No subfolders here.", "No hay subcarpetas aquí.", "Aucun sous-dossier ici."],
  "لا مجلدات ولا ملفات قابلة للقراءة في ما اخترته.": [
    "No readable folders or files in what you chose.",
    "No hay carpetas ni archivos legibles en lo que elegiste.",
    "Aucun dossier ni fichier lisible dans votre sélection.",
  ],
  "هذا المجلد لم يعد موجودًا في ما اخترته.": [
    "This folder no longer exists in what you chose.",
    "Esta carpeta ya no existe en lo que elegiste.",
    "Ce dossier n'existe plus dans votre sélection.",
  ],
  "المجلد كبير: عُرضت أول": [
    "Large folder: showing the first",
    "Carpeta grande: se muestran los primeros",
    "Grand dossier : affichage des premiers",
  ],
  "يُعرض أول 300 من": ["Showing the first 300 of", "Se muestran los primeros 300 de", "Affichage des 300 premiers sur"],
  "ملف — استعمل البحث للوصول إلى الباقي.": [
    "files — use search to reach the rest.",
    "archivos — usa la búsqueda para llegar al resto.",
    "fichiers — utilisez la recherche pour accéder au reste.",
  ],
  "ملف فقط.": ["files only.", "archivos solamente.", "fichiers seulement."],
  "فارغ": ["Empty", "Vacío", "Vide"],
  "عنصر واحد": ["1 item", "1 elemento", "1 élément"],
  "عنصران": ["2 items", "2 elementos", "2 éléments"],
  "عناصر": ["items", "elementos", "éléments"],
  "عنصرًا": ["items", "elementos", "éléments"],
  "لا ملفات": ["No files", "Sin archivos", "Aucun fichier"],
  "ملف واحد": ["1 file", "1 archivo", "1 fichier"],
  "ملفان": ["2 files", "2 archivos", "2 fichiers"],
  "ملفات": ["files", "archivos", "fichiers"],
  "ملفًا": ["files", "archivos", "fichiers"],
  "ملف": ["files", "archivos", "fichiers"],
  "ملف •": ["files •", "archivos •", "fichiers •"],
  "ملف من": ["files of", "archivos de", "fichiers sur"],
  "من": ["of", "de", "sur"],
  "في «": ["in «", "en «", "dans «"],
  "مجلد": ["folder", "carpeta", "dossier"],
  "مجلدات": ["folders", "carpetas", "dossiers"],
  "بايت": ["bytes", "bytes", "octets"],
  "كيلوبايت": ["KB", "KB", "Ko"],
  "ميجابايت": ["MB", "MB", "Mo"],
  "جيجابايت": ["GB", "GB", "Go"],
  "تيرابايت": ["TB", "TB", "To"],
  "بكسل": ["pixels", "píxeles", "pixels"],
  "خيارات إضافية": ["More options", "Más opciones", "Plus d'options"],
  "إغلاق القائمة": ["Close menu", "Cerrar menú", "Fermer le menu"],
  "إغلاق قائمة الخيارات": ["Close options menu", "Cerrar menú de opciones", "Fermer le menu d'options"],
  "خيارات مجلد": ["Folder options", "Opciones de carpeta", "Options du dossier"],
  "فتح المجلد": ["Open folder", "Abrir carpeta", "Ouvrir le dossier"],
  "فتح مجلد": ["Open folder", "Abrir carpeta", "Ouvrir le dossier"],
  "حفظ ملفاته في «ملفاتي» (": [
    "Save its files to «My files» (",
    "Guardar sus archivos en «Mis archivos» (",
    "Enregistrer ses fichiers dans «Mes fichiers» (",
  ],
  "حفظ في «ملفاتي»": ["Save to «My files»", "Guardar en «Mis archivos»", "Enregistrer dans «Mes fichiers»"],
  "في «ملفاتي»": ["in «My files»", "en «Mis archivos»", "dans «Mes fichiers»"],
  "حُفظ الملف في «ملفاتي»": [
    "File saved to «My files»",
    "Archivo guardado en «Mis archivos»",
    "Fichier enregistré dans «Mes fichiers»",
  ],
  "حُفظ": ["Saved", "Guardados", "Enregistrés"],
  "ملف في «ملفاتي»": ["files in «My files»", "archivos en «Mis archivos»", "fichiers dans «Mes fichiers»"],
  "تعذّر حفظ الملفات المحددة": [
    "Could not save the selected files",
    "No se pudieron guardar los archivos seleccionados",
    "Impossible d'enregistrer les fichiers sélectionnés",
  ],
  "المشاركة غير متاحة هنا — احفظ الملف في «ملفاتي» ثم شاركه منها": [
    "Sharing is not available here — save the file to «My files» then share it from there",
    "Compartir no está disponible aquí — guarda el archivo en «Mis archivos» y compártelo desde ahí",
    "Le partage n'est pas disponible ici — enregistrez le fichier dans «Mes fichiers» puis partagez-le depuis là",
  ],
  "تعذّرت قراءة هذا الملف": ["This file could not be read", "No se pudo leer este archivo", "Ce fichier n'a pas pu être lu"],
  "تحديد": ["Select", "Seleccionar", "Sélectionner"],
  "إلغاء التحديد": ["Clear selection", "Cancelar selección", "Annuler la sélection"],
  "الملفات المختارة": ["Selected files", "Archivos seleccionados", "Fichiers sélectionnés"],
  "ملفات مختارة": ["Selected files", "Archivos seleccionados", "Fichiers sélectionnés"],
  "ملفات مسحوبة": ["Dropped files", "Archivos arrastrados", "Fichiers déposés"],
  "تحديد لحفظ جماعي": ["Select for bulk save", "Seleccionar para guardado en grupo", "Sélectionner pour enregistrement groupé"],
  "إضافة إلى المفضلة": ["Add to favorites", "Añadir a favoritos", "Ajouter aux favoris"],
  "إزالة من المفضلة": ["Remove from favorites", "Quitar de favoritos", "Retirer des favoris"],
  "أُضيف إلى المفضلة": ["Added to favorites", "Añadido a favoritos", "Ajouté aux favoris"],
  "أُزيل من المفضلة": ["Removed from favorites", "Eliminado de favoritos", "Retiré des favoris"],
  "مستند جديد": ["New document", "Documento nuevo", "Nouveau document"],
  "اكتب مستندًا واحفظه في «ملفاتي»": [
    "Write a document and save it to «My files»",
    "Escribe un documento y guárdalo en «Mis archivos»",
    "Écrivez un document et enregistrez-le dans «Mes fichiers»",
  ],
  "مسح مستند": ["Scan a document", "Escanear un documento", "Scanner un document"],
  "امسح بالكاميرا أو من صورة": [
    "Scan with the camera or from an image",
    "Escanea con la cámara o desde una imagen",
    "Scannez avec l'appareil photo ou depuis une image",
  ],
  "فتح «ملفاتي»": ["Open «My files»", "Abrir «Mis archivos»", "Ouvrir «Mes fichiers»"],
  "الملفات المحفوظة داخل التطبيق وتنظيفها": [
    "Files saved inside the app and their cleanup",
    "Archivos guardados en la app y su limpieza",
    "Fichiers enregistrés dans l'application et leur nettoyage",
  ],
  "ملفاتي المحفوظة داخل التطبيق:": [
    "My files saved inside the app:",
    "Mis archivos guardados en la app:",
    "Mes fichiers enregistrés dans l'application :",
  ],
  "ملف داخل التطبيق (تحويلات ومسح وتحرير)": [
    "files inside the app (conversions, scans and edits)",
    "archivos en la app (conversiones, escaneos y ediciones)",
    "fichiers dans l'application (conversions, scans et modifications)",
  ],
  "لا ملفات محفوظة بعد — نتائج التحويل والمسح تظهر هنا": [
    "No saved files yet — conversion and scan results appear here",
    "Aún no hay archivos guardados — los resultados de conversión y escaneo aparecen aquí",
    "Aucun fichier enregistré pour le moment — les résultats de conversion et de scan s'affichent ici",
  ],
  "• على الجهاز فقط": ["• on the device only", "• solo en el dispositivo", "• sur l'appareil uniquement"],
  "على الجهاز فقط • بدون رفع": [
    "On the device only • no upload",
    "Solo en el dispositivo • sin subir nada",
    "Sur l'appareil uniquement • aucun envoi",
  ],

  // -------------------------------------------------------- statistics
  "الإحصائيات الكاملة": ["Full statistics", "Estadísticas completas", "Statistiques complètes"],
  "لا ملفات مفحوصة بعد": ["No files scanned yet", "Aún no se han escaneado archivos", "Aucun fichier analysé pour le moment"],
  "التوزيع حسب النوع": ["Distribution by type", "Distribución por tipo", "Répartition par type"],
  "التوزيع حسب النوع:": ["Distribution by type:", "Distribución por tipo:", "Répartition par type :"],
  "أكبر المجلدات": ["Largest folders", "Carpetas más grandes", "Plus grands dossiers"],
  "أكبر المجلدات:": ["Largest folders:", "Carpetas más grandes:", "Plus grands dossiers :"],
  "أكبر الملفات": ["Largest files", "Archivos más grandes", "Plus grands fichiers"],
  "أكبر الملفات:": ["Largest files:", "Archivos más grandes:", "Plus grands fichiers :"],
  "أحدث الملفات": ["Newest files", "Archivos más recientes", "Fichiers les plus récents"],
  "أحدث الملفات:": ["Newest files:", "Archivos más recientes:", "Fichiers les plus récents :"],
  "أقدم الملفات": ["Oldest files", "Archivos más antiguos", "Fichiers les plus anciens"],
  "أقدم الملفات:": ["Oldest files:", "Archivos más antiguos:", "Fichiers les plus anciens :"],
  "لا تواريخ ملفات متاحة.": [
    "No file dates available.",
    "No hay fechas de archivos disponibles.",
    "Aucune date de fichier disponible.",
  ],
  "غير معروف": ["Unknown", "Desconocido", "Inconnu"],
  "التاريخ:": ["Date:", "Fecha:", "Date :"],
  "المجلدات الممنوحة:": ["Granted folders:", "Carpetas concedidas:", "Dossiers accordés :"],
  "مجموع الملفات:": ["Total files:", "Total de archivos:", "Total de fichiers :"],
  "الحجم الكلي:": ["Total size:", "Tamaño total:", "Taille totale :"],
  "عدد المجلدات:": ["Number of folders:", "Número de carpetas:", "Nombre de dossiers :"],
  "حفظ التقرير": ["Save report", "Guardar informe", "Enregistrer le rapport"],
  "تنزيل التقرير": ["Download report", "Descargar informe", "Télécharger le rapport"],
  "مشاركة التقرير": ["Share report", "Compartir informe", "Partager le rapport"],
  "المشاركة غير متاحة هنا — احفظ التقرير في «ملفاتي»": [
    "Sharing is not available here — save the report to «My files»",
    "Compartir no está disponible aquí — guarda el informe en «Mis archivos»",
    "Le partage n'est pas disponible ici — enregistrez le rapport dans «Mes fichiers»",
  ],

  // ------------------------------------------------------------ my files
  "ملفاتي": ["My files", "Mis archivos", "Mes fichiers"],
  "ملفاتي المحفوظة": ["My saved files", "Mis archivos guardados", "Mes fichiers enregistrés"],
  "أقسام ملفاتي المحفوظة": ["My saved files sections", "Secciones de mis archivos guardados", "Sections de mes fichiers enregistrés"],
  "ملفات محفوظة داخل التطبيق": [
    "files saved inside the app",
    "archivos guardados en la app",
    "fichiers enregistrés dans l'application",
  ],
  "ابحث في ملفاتك...": ["Search your files...", "Busca en tus archivos...", "Rechercher dans vos fichiers..."],
  "ابحث في ملفاتك": ["Search your files", "Busca en tus archivos", "Rechercher dans vos fichiers"],
  "جارٍ تحميل ملفاتك…": ["Loading your files…", "Cargando tus archivos…", "Chargement de vos fichiers…"],
  "قائمة ملفاتي": ["My files list", "Lista de mis archivos", "Liste de mes fichiers"],
  "الملفات الأخيرة": ["Recent files", "Archivos recientes", "Fichiers récents"],
  "لا توجد ملفات بعد": ["No files yet", "Aún no hay archivos", "Aucun fichier pour le moment"],
  "لا نتائج مطابقة للبحث أو التصفية.": [
    "No results match the search or filter.",
    "Ningún resultado coincide con la búsqueda o el filtro.",
    "Aucun résultat ne correspond à la recherche ou au filtre.",
  ],
  "إضافة ملف": ["Add file", "Añadir archivo", "Ajouter un fichier"],
  "إضافة ملف إلى ملفاتي": ["Add a file to My files", "Añadir un archivo a Mis archivos", "Ajouter un fichier à Mes fichiers"],
  "اختر ملفات لإضافتها": ["Choose files to add", "Elige archivos para añadir", "Choisissez des fichiers à ajouter"],
  "تمت إضافة": ["Added", "Añadidos", "Ajoutés"],
  "ملف إلى «ملفاتي»": ["files to «My files»", "archivos a «Mis archivos»", "fichiers à «Mes fichiers»"],
  "عرض كقائمة": ["View as list", "Ver como lista", "Afficher en liste"],
  "عرض كشبكة": ["View as grid", "Ver como cuadrícula", "Afficher en grille"],
  "إعادة تسمية": ["Rename", "Renombrar", "Renommer"],
  // ------------------------------------------- native file-manager operations
  "فتح ببرنامج آخر": ["Open with another app", "Abrir con otra app", "Ouvrir avec une autre application"],
  "نقل إلى…": ["Move to…", "Mover a…", "Déplacer vers…"],
  "نسخ إلى…": ["Copy to…", "Copiar a…", "Copier vers…"],
  "خصائص": ["Properties", "Propiedades", "Propriétés"],
  "حذف من الهاتف": ["Delete from phone", "Eliminar del teléfono", "Supprimer du téléphone"],
  "حذف من الهاتف؟": ["Delete from phone?", "¿Eliminar del teléfono?", "Supprimer du téléphone ?"],
  "مجلد جديد داخله": ["New folder inside", "Carpeta nueva dentro", "Nouveau dossier dedans"],
  "مجلد جديد على الهاتف": ["New folder on phone", "Carpeta nueva en el teléfono", "Nouveau dossier sur le téléphone"],
  "يُنشأ في المجلد المعروض الآن": ["Created in the folder shown now", "Se crea en la carpeta mostrada ahora", "Créé dans le dossier affiché"],
  "مجلد جديد": ["New folder", "Carpeta nueva", "Nouveau dossier"],
  "اسم المجلد": ["Folder name", "Nombre de la carpeta", "Nom du dossier"],
  "سيُحذف المجلد وكل ما داخله من الهاتف نهائيًا، ولا يمكن التراجع.": [
    "The folder and everything inside it will be permanently deleted from the phone. This cannot be undone.",
    "La carpeta y todo su contenido se eliminarán definitivamente del teléfono. No se puede deshacer.",
    "Le dossier et tout son contenu seront définitivement supprimés du téléphone. Irréversible.",
  ],
  "سيُحذف الملف من الهاتف نهائيًا، ولا يمكن التراجع.": [
    "The file will be permanently deleted from the phone. This cannot be undone.",
    "El archivo se eliminará definitivamente del teléfono. No se puede deshacer.",
    "Le fichier sera définitivement supprimé du téléphone. Irréversible.",
  ],
  "النوع:": ["Type:", "Tipo:", "Type :"],
  "الحجم:": ["Size:", "Tamaño:", "Taille :"],
  "العناصر:": ["Items:", "Elementos:", "Éléments :"],
  "آخر تعديل:": ["Last modified:", "Última modificación:", "Dernière modification :"],
  "المسار:": ["Path:", "Ruta:", "Chemin :"],
  "حذف نهائيًا": ["Delete permanently", "Eliminar definitivamente", "Supprimer définitivement"],
  "حفظ الاسم": ["Save name", "Guardar nombre", "Enregistrer le nom"],
  "نقل هنا": ["Move here", "Mover aquí", "Déplacer ici"],
  "نسخ هنا": ["Copy here", "Copiar aquí", "Copier ici"],
  "إنشاء": ["Create", "Crear", "Créer"],
  "تأكيد الحذف من الهاتف": ["Confirm deletion from phone", "Confirmar eliminación del teléfono", "Confirmer la suppression du téléphone"],
  "حفظ الاسم الجديد": ["Save the new name", "Guardar el nombre nuevo", "Enregistrer le nouveau nom"],
  "تأكيد النقل": ["Confirm move", "Confirmar traslado", "Confirmer le déplacement"],
  "تأكيد النسخ": ["Confirm copy", "Confirmar copia", "Confirmer la copie"],
  "إنشاء المجلد": ["Create folder", "Crear carpeta", "Créer le dossier"],
  "حُذف المجلد من الهاتف": ["Folder deleted from phone", "Carpeta eliminada del teléfono", "Dossier supprimé du téléphone"],
  "حُذف الملف من الهاتف": ["File deleted from phone", "Archivo eliminado del teléfono", "Fichier supprimé du téléphone"],
  "أُعيدت تسمية العنصر": ["Item renamed", "Elemento renombrado", "Élément renommé"],
  "نُقل العنصر": ["Item moved", "Elemento movido", "Élément déplacé"],
  "نُسخ العنصر": ["Item copied", "Elemento copiado", "Élément copié"],
  "أُنشئ المجلد": ["Folder created", "Carpeta creada", "Dossier créé"],
  "يوجد عنصر بهذا الاسم هناك": ["An item with this name already exists there", "Ya existe un elemento con ese nombre allí", "Un élément portant ce nom existe déjà là"],
  "لم يُعثر على العنصر — حدّث العرض": ["Item not found — refresh the view", "Elemento no encontrado: actualiza la vista", "Élément introuvable — actualisez l'affichage"],
  "لم يُمنح إذن الوصول إلى الملفات": ["File access permission was not granted", "No se concedió el permiso de acceso a archivos", "L'accès aux fichiers n'a pas été accordé"],
  "العنصر موجود هناك أصلًا": ["The item is already there", "El elemento ya está allí", "L'élément y est déjà"],
  "لا يوجد تطبيق على الهاتف يفتح هذا الملف": ["No app on the phone can open this file", "Ninguna app del teléfono puede abrir este archivo", "Aucune application du téléphone ne peut ouvrir ce fichier"],
  "اسم غير صالح": ["Invalid name", "Nombre no válido", "Nom invalide"],
  "تعذّرت العملية على الهاتف": ["The operation failed on the phone", "La operación falló en el teléfono", "L'opération a échoué sur le téléphone"],
  // ------------------------------------------- multi-select / batch ops
  "تم تحديد": ["Selected", "Seleccionados", "Sélectionnés"],
  "عنصر": ["items", "elementos", "éléments"],
  "تحديد الكل": ["Select all", "Seleccionar todo", "Tout sélectionner"],
  "إلغاء تحديد الكل": ["Deselect all", "Deseleccionar todo", "Tout désélectionner"],
  "نقل": ["Move", "Mover", "Déplacer"],
  "حذف المحدد من الهاتف": ["Delete selected from phone", "Eliminar seleccionados del teléfono", "Supprimer la sélection du téléphone"],
  "حذف المحدد من الهاتف؟": ["Delete selected from phone?", "¿Eliminar seleccionados del teléfono?", "Supprimer la sélection du téléphone ?"],
  "نقل المحدد إلى": ["Move selected to", "Mover seleccionados a", "Déplacer la sélection vers"],
  "نسخ المحدد إلى": ["Copy selected to", "Copiar seleccionados a", "Copier la sélection vers"],
  "نقل المحدد إلى…": ["Move selected to…", "Mover seleccionados a…", "Déplacer la sélection vers…"],
  "نسخ المحدد إلى…": ["Copy selected to…", "Copiar seleccionados a…", "Copier la sélection vers…"],
  "سيُحذف": ["Will delete", "Se eliminarán", "Suppression de"],
  "عنصر من الهاتف نهائيًا، بما فيه المجلدات وكل ما داخلها، ولا يمكن التراجع.": [
    "items permanently from the phone, including folders and everything inside them. This cannot be undone.",
    "elementos definitivamente del teléfono, incluidas las carpetas y todo su contenido. No se puede deshacer.",
    "éléments définitivement du téléphone, dossiers et contenu inclus. Irréversible.",
  ],
  "تأكيد حذف المحدد من الهاتف": ["Confirm deleting selected from phone", "Confirmar eliminación de seleccionados", "Confirmer la suppression de la sélection"],
  "تأكيد نقل المحدد": ["Confirm moving selected", "Confirmar traslado de seleccionados", "Confirmer le déplacement de la sélection"],
  "تأكيد نسخ المحدد": ["Confirm copying selected", "Confirmar copia de seleccionados", "Confirmer la copie de la sélection"],
  "نُقل": ["Moved", "Movidos", "Déplacés"],
  "نُسخ": ["Copied", "Copiados", "Copiés"],
  "وتعذّر": ["and failed", "y fallaron", "et échecs"],
  "تعذّرت العملية على كل العناصر المحددة": [
    "The operation failed for all selected items",
    "La operación falló para todos los elementos seleccionados",
    "L'opération a échoué pour tous les éléments sélectionnés",
  ],
  "لا عناصر محددة من الهاتف": ["No phone items selected", "Ningún elemento del teléfono seleccionado", "Aucun élément du téléphone sélectionné"],
  "حدّد ملفات للمشاركة — المجلدات لا تُشارك": [
    "Select files to share — folders cannot be shared",
    "Selecciona archivos para compartir: las carpetas no se comparten",
    "Sélectionnez des fichiers à partager — les dossiers ne se partagent pas",
  ],
  "شُورك": ["Shared", "Compartidos", "Partagés"],
  "ملف وتعذّر": ["files, failed", "archivos, fallaron", "fichiers, échecs"],
  "تعذّرت مشاركة الملفات المحددة": [
    "Could not share the selected files",
    "No se pudieron compartir los archivos seleccionados",
    "Impossible de partager les fichiers sélectionnés",
  ],
  "المشاركة غير متاحة هنا — احفظ الملفات في «ملفاتي» ثم شاركها منها": [
    "Sharing is not available here — save the files to «My files» and share from there",
    "Compartir no está disponible aquí: guarda los archivos en «Mis archivos» y compártelos desde allí",
    "Partage indisponible ici — enregistrez les fichiers dans «Mes fichiers» puis partagez-les",
  ],

  "الاسم الجديد": ["New name", "Nombre nuevo", "Nouveau nom"],
  "حذف «": ["Delete «", "Eliminar «", "Supprimer «"],
  "» نهائيًا؟": ["» permanently?", "» definitivamente?", "» définitivement ?"],
  "مستندات": ["Documents", "Documentos", "Documents"],
  "صور": ["Images", "Imágenes", "Images"],
  "صوتيات": ["Audio", "Audio", "Audio"],
  "مضغوطة": ["Compressed", "Comprimidos", "Compressés"],
  "أخرى": ["Other", "Otros", "Autres"],

  // --------------------------------------------------------- storage card
  "لا ملفات محفوظة بعد داخل التطبيق": [
    "No files saved inside the app yet",
    "Aún no hay archivos guardados en la app",
    "Aucun fichier enregistré dans l'application pour le moment",
  ],
  "مستخدمة •": ["used •", "usado •", "utilisé •"],
  "ملف محفوظ على جهازك": [
    "files saved on your device",
    "archivos guardados en tu dispositivo",
    "fichiers enregistrés sur votre appareil",
  ],
  "تنظيف مساحة التخزين": ["Clean up storage", "Limpiar almacenamiento", "Nettoyer le stockage"],
  "تنظيف": ["Clean up", "Limpiar", "Nettoyer"],
  ". انقل أكبر الملفات إلى سلة المحذوفات، وتتحرر مساحتها عند إفراغ السلة.": [
    ". Move the largest files to the trash; their space is freed when you empty it.",
    ". Mueve los archivos más grandes a la papelera; su espacio se libera al vaciarla.",
    ". Déplacez les plus grands fichiers vers la corbeille ; leur espace est libéré quand vous la videz.",
  ],

  // --------------------------------------------------------- trash bin
  "سلة المحذوفات": ["Trash", "Papelera", "Corbeille"],
  "قائمة سلة المحذوفات": ["Trash list", "Lista de la papelera", "Liste de la corbeille"],
  "جارٍ تحميل سلة المحذوفات…": [
    "Loading trash…",
    "Cargando la papelera…",
    "Chargement de la corbeille…",
  ],
  "الملفات المحذوفة من «ملفاتي» تبقى هنا 30 يومًا ثم تُحذف نهائيًا. استرجع ما تحتاجه قبل ذلك، أو احذفه نهائيًا الآن لتحرير مساحته.":
    [
      "Files deleted from «My files» stay here for 30 days, then are deleted permanently. Restore what you need before that, or delete it permanently now to free its space.",
      "Los archivos eliminados de «Mis archivos» permanecen aquí 30 días y luego se eliminan definitivamente. Restaura lo que necesites antes, o elimínalo definitivamente ahora para liberar su espacio.",
      "Les fichiers supprimés de « Mes fichiers » restent ici 30 jours, puis sont supprimés définitivement. Restaurez ce qu'il vous faut avant, ou supprimez-les définitivement maintenant pour libérer leur espace.",
    ],
  "السلة فارغة": ["Trash is empty", "La papelera está vacía", "La corbeille est vide"],
  "لا ملفات محذوفة. ما تحذفه من «ملفاتي» يظهر هنا لتسترجعه عند الحاجة.": [
    "No deleted files. What you delete from «My files» appears here so you can restore it when needed.",
    "No hay archivos eliminados. Lo que elimines de «Mis archivos» aparece aquí para restaurarlo cuando lo necesites.",
    "Aucun fichier supprimé. Ce que vous supprimez de « Mes fichiers » apparaît ici pour le restaurer au besoin.",
  ],
  "فارغة — ما تحذفه يبقى هنا 30 يومًا": [
    "Empty — what you delete stays here for 30 days",
    "Vacía — lo que elimines permanece aquí 30 días",
    "Vide — ce que vous supprimez reste ici 30 jours",
  ],
  "ملف محذوف — استرجع أو احذف نهائيًا": [
    "deleted files — restore or delete permanently",
    "archivos eliminados — restaura o elimina definitivamente",
    "fichiers supprimés — restaurez ou supprimez définitivement",
  ],
  "استرجع أو احذف نهائيًا": [
    "restore or delete permanently",
    "restaura o elimina definitivamente",
    "restaurez ou supprimez définitivement",
  ],
  "إفراغ السلة": ["Empty trash", "Vaciar la papelera", "Vider la corbeille"],
  "إفراغ نهائي": ["Empty permanently", "Vaciar definitivamente", "Vider définitivement"],
  "حذف كل ملفات السلة نهائيًا؟ لا يمكن التراجع.": [
    "Delete all trash files permanently? This cannot be undone.",
    "¿Eliminar definitivamente todos los archivos de la papelera? No se puede deshacer.",
    "Supprimer définitivement tous les fichiers de la corbeille ? Action irréversible.",
  ],
  "تم إفراغ سلة المحذوفات": [
    "Trash emptied",
    "Papelera vaciada",
    "Corbeille vidée",
  ],
  "استرجاع": ["Restore", "Restaurar", "Restaurer"],
  "تم استرجاع الملف إلى «ملفاتي»": [
    "File restored to «My files»",
    "Archivo restaurado a «Mis archivos»",
    "Fichier restauré dans « Mes fichiers »",
  ],
  "حُذف": ["Deleted", "Eliminado", "Supprimé"],
  "الحذف النهائي بعد أيام:": [
    "Permanent deletion in days:",
    "Eliminación definitiva en días:",
    "Suppression définitive dans (jours) :",
  ],
  "حذف نهائي": ["Delete permanently", "Eliminar definitivamente", "Supprimer définitivement"],
  "حُذف الملف نهائيًا": [
    "File deleted permanently",
    "Archivo eliminado definitivamente",
    "Fichier supprimé définitivement",
  ],
  "لا يمكن التراجع.": [
    "This cannot be undone.",
    "No se puede deshacer.",
    "Action irréversible.",
  ],
  "نهائيًا": ["permanently", "definitivamente", "définitivement"],
  "نقل «": ["Move «", "Mover «", "Déplacer «"],
  "» إلى سلة المحذوفات؟": [
    "» to the trash?",
    "» a la papelera?",
    "» vers la corbeille ?",
  ],
  "نقل إلى السلة": ["Move to trash", "Mover a la papelera", "Déplacer vers la corbeille"],
  "نُقل الملف إلى سلة المحذوفات": [
    "File moved to trash",
    "Archivo movido a la papelera",
    "Fichier déplacé vers la corbeille",
  ],
  "نقل كل الملفات المحفوظة إلى سلة المحذوفات؟": [
    "Move all saved files to the trash?",
    "¿Mover todos los archivos guardados a la papelera?",
    "Déplacer tous les fichiers enregistrés vers la corbeille ?",
  ],
  "نقل الكل إلى السلة": [
    "Move all to trash",
    "Mover todo a la papelera",
    "Tout déplacer vers la corbeille",
  ],
  "نقل كل الملفات المحفوظة إلى السلة": [
    "Move all saved files to trash",
    "Mover todos los archivos guardados a la papelera",
    "Déplacer tous les fichiers enregistrés vers la corbeille",
  ],
  "نُقلت كل الملفات المحفوظة إلى سلة المحذوفات": [
    "All saved files moved to trash",
    "Todos los archivos guardados se movieron a la papelera",
    "Tous les fichiers enregistrés ont été déplacés vers la corbeille",
  ],
  "ملفاتك المحفوظة داخل التطبيق:": [
    "Your files saved inside the app:",
    "Tus archivos guardados en la app:",
    "Vos fichiers enregistrés dans l'application :",
  ],

  // ------------------------------------------------------------ tools list
  "اضغط على قسم لعرض أدواته.": [
    "Tap a section to see its tools.",
    "Toca una sección para ver sus herramientas.",
    "Touchez une section pour voir ses outils.",
  ],
  "حوّل أي ملف من صيغة إلى أخرى": [
    "Convert any file from one format to another",
    "Convierte cualquier archivo de un formato a otro",
    "Convertissez n'importe quel fichier d'un format à un autre",
  ],
  "أداة": ["tool", "herramienta", "outil"],
  "أدوات": ["tools", "herramientas", "outils"],
  "إغلاق القسم": ["Close section", "Cerrar sección", "Fermer la section"],
  "فتح الملفات": ["Open files", "Abrir archivos", "Ouvrir des fichiers"],
  "الماسح": ["Scanner", "Escáner", "Scanner"],
  "تحرير وكتابة": ["Edit & write", "Editar y escribir", "Éditer et écrire"],
  "النص": ["Text", "Texto", "Texte"],
  "افتح أي ملف": ["Open any file", "Abrir cualquier archivo", "Ouvrir un fichier"],
  "اعرض PDF وWord وExcel وPowerPoint والصور والنص، ثم حرّر أو حوّل.": [
    "View PDF, Word, Excel, PowerPoint, images and text, then edit or convert.",
    "Consulta PDF, Word, Excel, PowerPoint, imágenes y texto, y luego edita o convierte.",
    "Affichez PDF, Word, Excel, PowerPoint, images et texte, puis modifiez ou convertissez.",
  ],
  "امسح الأوراق بالكاميرا: قصّ وتنظيف وتحسين، ثم PDF.": [
    "Scan papers with the camera: crop, clean and enhance, then PDF.",
    "Escanea papeles con la cámara: recorta, limpia y mejora, y luego PDF.",
    "Scannez des papiers avec l'appareil photo : recadrez, nettoyez et améliorez, puis PDF.",
  ],
  "اقرأ النص في الصور والممسوحات بالعربية والفرنسية والإنجليزية.": [
    "Read text in images and scans in Arabic, French and English.",
    "Lee texto en imágenes y escaneos en árabe, francés e inglés.",
    "Lisez le texte des images et scans en arabe, français et anglais.",
  ],
  "امسح رمز QR بالكاميرا أو من صورة، وافتح الرابط أو انسخه.": [
    "Scan a QR code with the camera or from an image, and open the link or copy it.",
    "Escanea un código QR con la cámara o desde una imagen, y abre el enlace o cópialo.",
    "Scannez un code QR avec l'appareil photo ou depuis une image, et ouvrez le lien ou copiez-le.",
  ],
  "حرّر النص مثل Word": ["Edit text like Word", "Editar texto como en Word", "Éditer le texte comme Word"],
  "افتح ملف Word أو PDF أو نص، غيّر الكلمات والتنسيق، ثم احفظ.": [
    "Open a Word, PDF or text file, change the words and formatting, then save.",
    "Abre un archivo Word, PDF o de texto, cambia las palabras y el formato, y guarda.",
    "Ouvrez un fichier Word, PDF ou texte, modifiez les mots et la mise en forme, puis enregistrez.",
  ],
  "اكتب ووقّع على الملفات": ["Write and sign on files", "Escribir y firmar en archivos", "Écrire et signer sur des fichiers"],
  "أضف نصًا وتوقيعًا ورسومات وتظليلًا على PDF أو صورة.": [
    "Add text, a signature, drawings and highlighting to a PDF or image.",
    "Añade texto, firma, dibujos y resaltado a un PDF o una imagen.",
    "Ajoutez du texte, une signature, des dessins et du surlignage à un PDF ou une image.",
  ],
  "اجمع PDF والصور وWord وExcel وPowerPoint في PDF واحد.": [
    "Combine PDF, images, Word, Excel and PowerPoint into one PDF.",
    "Combina PDF, imágenes, Word, Excel y PowerPoint en un solo PDF.",
    "Combinez PDF, images, Word, Excel et PowerPoint en un seul PDF.",
  ],
  "حذف وإعادة ترتيب الصفحات": [
    "Delete and reorder pages",
    "Eliminar y reordenar páginas",
    "Supprimer et réordonner les pages",
  ],
  "احذف صفحات من PDF، غيّر ترتيبها أو دوّرها.": [
    "Delete pages from a PDF, reorder or rotate them.",
    "Elimina páginas de un PDF, reordénalas o gíralas.",
    "Supprimez des pages d'un PDF, réordonnez-les ou pivotez-les.",
  ],
  "ضغط ملفات PDF": ["Compress PDF files", "Comprimir archivos PDF", "Compresser des fichiers PDF"],
  "صغّر حجم PDF كثيرًا، مثالي للممسوحات والصور.": [
    "Shrink a PDF a lot, ideal for scans and images.",
    "Reduce mucho un PDF, ideal para escaneos e imágenes.",
    "Réduisez fortement un PDF, idéal pour les scans et les images.",
  ],
  "PDF إلى Word": ["PDF to Word", "PDF a Word", "PDF vers Word"],
  "ملف DOCX قابل للتحرير بنص المستند، بما فيه العربية.": [
    "An editable DOCX file with the document text, including Arabic.",
    "Un archivo DOCX editable con el texto del documento, incluido el árabe.",
    "Un fichier DOCX modifiable avec le texte du document, y compris l'arabe.",
  ],
  "PDF إلى صور": ["PDF to images", "PDF a imágenes", "PDF vers images"],
  "كل صفحة كصورة JPG أو PNG عالية الجودة.": [
    "Each page as a high-quality JPG or PNG image.",
    "Cada página como imagen JPG o PNG de alta calidad.",
    "Chaque page en image JPG ou PNG de haute qualité.",
  ],
  "PDF إلى نص": ["PDF to text", "PDF a texto", "PDF vers texte"],
  "استخرج كل النص إلى ملف TXT.": [
    "Extract all the text to a TXT file.",
    "Extrae todo el texto a un archivo TXT.",
    "Extrayez tout le texte vers un fichier TXT.",
  ],
  "Word إلى PDF": ["Word to PDF", "Word a PDF", "Word vers PDF"],
  "DOCX إلى PDF مع الجداول والصور والقوائم والعناوين.": [
    "DOCX to PDF with tables, images, lists and headings.",
    "DOCX a PDF con tablas, imágenes, listas y títulos.",
    "DOCX vers PDF avec tableaux, images, listes et titres.",
  ],
  "Word إلى نص": ["Word to text", "Word a texto", "Word vers texte"],
  "استخرج نص DOCX إلى ملف TXT.": [
    "Extract DOCX text to a TXT file.",
    "Extrae el texto DOCX a un archivo TXT.",
    "Extrayez le texte DOCX vers un fichier TXT.",
  ],
  "Word إلى HTML": ["Word to HTML", "Word a HTML", "Word vers HTML"],
  "صفحة ويب بتنسيق المستند وصوره.": [
    "A web page with the document formatting and images.",
    "Una página web con el formato y las imágenes del documento.",
    "Une page web avec la mise en forme et les images du document.",
  ],
  "الصور إلى PDF": ["Images to PDF", "Imágenes a PDF", "Images vers PDF"],
  "اجمع صورة أو صورًا كثيرة في PDF واحد.": [
    "Combine one or many images into one PDF.",
    "Combina una o muchas imágenes en un solo PDF.",
    "Combinez une ou plusieurs images en un seul PDF.",
  ],
  "JPG وPNG وWebP وBMP من صيغة إلى أخرى.": [
    "JPG, PNG, WebP and BMP from one format to another.",
    "JPG, PNG, WebP y BMP de un formato a otro.",
    "JPG, PNG, WebP et BMP d'un format à un autre.",
  ],
  "صغّر حجم الصور مع الحفاظ على جودة جيدة.": [
    "Shrink images while keeping good quality.",
    "Reduce las imágenes manteniendo buena calidad.",
    "Réduisez les images en gardant une bonne qualité.",
  ],
  "Excel إلى PDF": ["Excel to PDF", "Excel a PDF", "Excel vers PDF"],
  "كل ورقة كجدول نظيف مضبوط على الصفحة.": [
    "Each sheet as a clean table fitted to the page.",
    "Cada hoja como una tabla limpia ajustada a la página.",
    "Chaque feuille en tableau propre ajusté à la page.",
  ],
  "Excel إلى CSV": ["Excel to CSV", "Excel a CSV", "Excel vers CSV"],
  "كل ورقة كملف CSV يفتح صحيحًا في Excel.": [
    "Each sheet as a CSV file that opens correctly in Excel.",
    "Cada hoja como archivo CSV que se abre bien en Excel.",
    "Chaque feuille en fichier CSV qui s'ouvre correctement dans Excel.",
  ],
  "CSV إلى Excel": ["CSV to Excel", "CSV a Excel", "CSV vers Excel"],
  "حوّل CSV إلى مصنف XLSX مع بقاء الأرقام أرقامًا.": [
    "Convert CSV to an XLSX workbook keeping numbers as numbers.",
    "Convierte CSV a un libro XLSX manteniendo los números como números.",
    "Convertissez le CSV en classeur XLSX en gardant les nombres comme nombres.",
  ],
  "PowerPoint إلى PDF": ["PowerPoint to PDF", "PowerPoint a PDF", "PowerPoint vers PDF"],
  "كل شريحة كصفحة PDF بنصها وصورها.": [
    "Each slide as a PDF page with its text and images.",
    "Cada diapositiva como página PDF con su texto e imágenes.",
    "Chaque diapositive en page PDF avec son texte et ses images.",
  ],
  "نص إلى PDF": ["Text to PDF", "Texto a PDF", "Texte vers PDF"],
  "ملف TXT كمستند PDF نظيف.": [
    "A TXT file as a clean PDF document.",
    "Un archivo TXT como documento PDF limpio.",
    "Un fichier TXT en document PDF propre.",
  ],
  "نص إلى Word": ["Text to Word", "Texto a Word", "Texte vers Word"],
  "ملف TXT كمستند DOCX قابل للتحرير.": [
    "A TXT file as an editable DOCX document.",
    "Un archivo TXT como documento DOCX editable.",
    "Un fichier TXT en document DOCX modifiable.",
  ],

  // ------------------------------------------------------------ converter
  "اختر صيغة الملف وصيغة الإخراج، ثم اختر الملف واضغط «تحويل الملف الآن»": [
    "Choose the file format and output format, then choose the file and tap «Convert file now»",
    "Elige el formato del archivo y el formato de salida, luego elige el archivo y toca «Convertir archivo ahora»",
    "Choisissez le format du fichier et le format de sortie, puis choisissez le fichier et touchez «Convertir le fichier»",
  ],
  "اختيار الصيغ": ["Choose formats", "Elegir formatos", "Choisir les formats"],
  "من صيغة:": ["From format:", "Desde formato:", "Format source :"],
  "إلى صيغة:": ["To format:", "A formato:", "Format de sortie :"],
  "تبديل الصيغتين": ["Swap formats", "Intercambiar formatos", "Inverser les formats"],
  "لا يوجد تحويل عكسي لهذه الصيغتين": [
    "There is no reverse conversion for these two formats",
    "No hay conversión inversa para estos dos formatos",
    "Il n'y a pas de conversion inverse pour ces deux formats",
  ],
  "اختر الملف المراد تحويله": [
    "Choose the file to convert",
    "Elige el archivo a convertir",
    "Choisissez le fichier à convertir",
  ],
  "اختر ملفًا من الجهاز": ["Choose a file from the device", "Elige un archivo del dispositivo", "Choisissez un fichier de l'appareil"],
  "أو اسحب وأفلت الملف هنا": ["Or drag and drop the file here", "O arrastra y suelta el archivo aquí", "Ou glissez-déposez le fichier ici"],
  "يدعم": ["Supports", "Admite", "Prend en charge"],
  "خيارات التحويل": ["Conversion options", "Opciones de conversión", "Options de conversion"],
  "جودة الصور ومستوى الضغط": [
    "Image quality and compression level",
    "Calidad de imagen y nivel de compresión",
    "Qualité d'image et niveau de compression",
  ],
  "مستوى ضغط PDF": ["PDF compression level", "Nivel de compresión PDF", "Niveau de compression PDF"],
  "متوازن": ["Balanced", "Equilibrado", "Équilibré"],
  "جودة عالية": ["High quality", "Alta calidad", "Haute qualité"],
  "أقصى ضغط": ["Maximum compression", "Compresión máxima", "Compression maximale"],
  "اختر ملفًا أولًا لتفعيل التحويل.": [
    "Choose a file first to enable conversion.",
    "Elige primero un archivo para activar la conversión.",
    "Choisissez d'abord un fichier pour activer la conversion.",
  ],
  "تحويل الملف الآن": ["Convert file now", "Convertir archivo ahora", "Convertir le fichier"],
  "جارٍ التحويل…": ["Converting…", "Convirtiendo…", "Conversion…"],
  "حدث خطأ أثناء التحويل. تحقق من الملف وحاول مجددًا.": [
    "An error occurred during conversion. Check the file and try again.",
    "Ocurrió un error durante la conversión. Comprueba el archivo e inténtalo de nuevo.",
    "Une erreur s'est produite pendant la conversion. Vérifiez le fichier et réessayez.",
  ],
  "عمليات التحويل الأخيرة": ["Recent conversions", "Conversiones recientes", "Conversions récentes"],
  "سجل التحويلات": ["Conversion history", "Historial de conversiones", "Historique des conversions"],
  "لا عمليات تحويل بعد. ستظهر هنا بعد أول تحويل.": [
    "No conversions yet. They will appear here after the first conversion.",
    "Aún no hay conversiones. Aparecerán aquí tras la primera conversión.",
    "Aucune conversion pour le moment. Elles apparaîtront ici après la première conversion.",
  ],
  "مكتمل": ["Completed", "Completado", "Terminé"],
  "فتح ملفاتي لعرض": ["Open My files to view", "Abrir Mis archivos para ver", "Ouvrir Mes fichiers pour afficher"],
  "صور (JPG/PNG/WEBP)": ["Images (JPG/PNG/WEBP)", "Imágenes (JPG/PNG/WEBP)", "Images (JPG/PNG/WEBP)"],
  "صور JPG": ["JPG images", "Imágenes JPG", "Images JPG"],
  "نص (TXT)": ["Text (TXT)", "Texto (TXT)", "Texte (TXT)"],
  "PDF مضغوط": ["Compressed PDF", "PDF comprimido", "PDF compressé"],
  "• تتم المعالجة على جهازك": ["• Processed on your device", "• Se procesa en tu dispositivo", "• Traité sur votre appareil"],
  "تنزيل الكل في ملف ZIP (": ["Download all as ZIP (", "Descargar todo en ZIP (", "Tout télécharger en ZIP ("],
  "إزالة": ["Remove", "Quitar", "Retirer"],

  // ------------------------------------------------------------ PDF tools
  "أدوات PDF احترافية ومتكاملة": [
    "Professional, complete PDF tools",
    "Herramientas PDF profesionales y completas",
    "Outils PDF professionnels et complets",
  ],
  "كل ما تحتاجه لتعديل ودمج وضغط ملفات PDF في مكان واحد.": [
    "Everything you need to edit, merge and compress PDF files in one place.",
    "Todo lo que necesitas para editar, combinar y comprimir archivos PDF en un solo lugar.",
    "Tout ce qu'il vous faut pour modifier, fusionner et compresser des fichiers PDF au même endroit.",
  ],
  "الأكثر استخدامًا": ["Most used", "Más usados", "Les plus utilisés"],
  "بحث في الأدوات": ["Search tools", "Buscar herramientas", "Rechercher des outils"],
  "ملفات PDF المحفوظة": ["Saved PDF files", "Archivos PDF guardados", "Fichiers PDF enregistrés"],
  "آخر ملفات PDF": ["Recent PDF files", "Archivos PDF recientes", "Fichiers PDF récents"],
  "لا ملفات PDF محفوظة بعد. ادمج أو امسح أو حوّل وستظهر هنا.": [
    "No saved PDF files yet. Merge, scan or convert and they will appear here.",
    "Aún no hay archivos PDF guardados. Combina, escanea o convierte y aparecerán aquí.",
    "Aucun fichier PDF enregistré pour le moment. Fusionnez, scannez ou convertissez et ils apparaîtront ici.",
  ],
  "حماية بكلمة مرور": ["Password protection", "Protección con contraseña", "Protection par mot de passe"],
  "حماية PDF بكلمة مرور": ["Protect PDF with a password", "Proteger PDF con contraseña", "Protéger le PDF par mot de passe"],
  "تشفير ملفات PDF بكلمة مرور غير متاح حاليًا في نسخة المتصفح من «أدواتي»، لأن مكتبات PDF التي تعمل على الجهاز لا تدعم التشفير. لن نخدعك بزر لا يعمل.": [
    "Password-encrypting PDF files is not currently available in the browser version of «My Tools», because the on-device PDF libraries do not support encryption. We will not fool you with a button that does not work.",
    "El cifrado de archivos PDF con contraseña no está disponible actualmente en la versión de navegador de «Mis herramientas», porque las bibliotecas PDF del dispositivo no admiten cifrado. No te engañaremos con un botón que no funciona.",
    "Le chiffrement des fichiers PDF par mot de passe n'est pas disponible actuellement dans la version navigateur de «Mes outils», car les bibliothèques PDF sur l'appareil ne prennent pas en charge le chiffrement. Nous ne vous tromperons pas avec un bouton qui ne fonctionne pas.",
  ],
  "في المقابل يمكنك قفل التطبيق نفسه برقم سري من الإعدادات، حتى لا يفتح أحد ملفاتك المحفوظة هنا.": [
    "Instead, you can lock the app itself with a PIN from Settings, so nobody opens your saved files here.",
    "En su lugar, puedes bloquear la propia app con un PIN desde Ajustes, para que nadie abra tus archivos guardados aquí.",
    "À la place, vous pouvez verrouiller l'application elle-même avec un code PIN depuis les Réglages, afin que personne n'ouvre vos fichiers enregistrés ici.",
  ],
  "قفل التطبيق برقم سري": ["Lock the app with a PIN", "Bloquear la app con PIN", "Verrouiller l'application avec un code PIN"],

  // ---------------------------------------------------------------- merge
  "دمج ملفات PDF": ["Merge PDF files", "Combinar archivos PDF", "Fusionner des fichiers PDF"],
  "أضف الملفات، رتّبها بالأسهم، ثم اضغط «دمج الملفات الآن»": [
    "Add the files, reorder them with the arrows, then tap «Merge files now»",
    "Añade los archivos, ordénalos con las flechas y toca «Combinar archivos ahora»",
    "Ajoutez les fichiers, réordonnez-les avec les flèches, puis touchez «Fusionner les fichiers»",
  ],
  "الملفات المراد دمجها": ["Files to merge", "Archivos a combinar", "Fichiers à fusionner"],
  "اختر ملفات PDF للدمج": ["Choose PDF files to merge", "Elige archivos PDF para combinar", "Choisissez des fichiers PDF à fusionner"],
  "اختر ملفات للدمج": ["Choose files to merge", "Elige archivos para combinar", "Choisissez des fichiers à fusionner"],
  "إضافة ملف PDF آخر": ["Add another PDF file", "Añadir otro archivo PDF", "Ajouter un autre fichier PDF"],
  "رفع": ["Move up", "Subir", "Monter"],
  "خفض": ["Move down", "Bajar", "Descendre"],
  "صفحة": ["pages", "páginas", "pages"],
  "ملخص الدمج": ["Merge summary", "Resumen de la combinación", "Résumé de la fusion"],
  "إجمالي:": ["Total:", "Total:", "Total :"],
  "دمج الملفات الآن": ["Merge files now", "Combinar archivos ahora", "Fusionner les fichiers"],
  "جارٍ الدمج…": ["Merging…", "Combinando…", "Fusion…"],
  "رتّب الملفات بالأسهم، ثم ادمجها في PDF واحد. يقبل PDF والصور وWord وExcel وPowerPoint.": [
    "Reorder the files with the arrows, then merge them into one PDF. Accepts PDF, images, Word, Excel and PowerPoint.",
    "Ordena los archivos con las flechas y combínalos en un solo PDF. Acepta PDF, imágenes, Word, Excel y PowerPoint.",
    "Réordonnez les fichiers avec les flèches, puis fusionnez-les en un seul PDF. Accepte PDF, images, Word, Excel et PowerPoint.",
  ],
  "اسم الملف المدمج الجديد:": [
    "Name of the new merged file:",
    "Nombre del nuevo archivo combinado:",
    "Nom du nouveau fichier fusionné :",
  ],
  "تعذّر دمج الملفات. تحقق من الملفات وحاول مجددًا.": [
    "Could not merge the files. Check the files and try again.",
    "No se pudieron combinar los archivos. Comprueba los archivos e inténtalo de nuevo.",
    "Impossible de fusionner les fichiers. Vérifiez les fichiers et réessayez.",
  ],
  "صيغة غير مدعومة للدمج:": [
    "Format not supported for merging:",
    "Formato no compatible para combinar:",
    "Format non pris en charge pour la fusion :",
  ],

  // ----------------------------------------------------------- image tools
  "ضغط الصور الذكي": ["Smart image compression", "Compresión inteligente de imágenes", "Compression intelligente d'images"],
  "قلّل حجم صورك حتى 90٪ مع الحفاظ على دقة وجودة عالية.": [
    "Reduce your image size by up to 90% while keeping high resolution and quality.",
    "Reduce el tamaño de tus imágenes hasta un 90% manteniendo alta resolución y calidad.",
    "Réduisez la taille de vos images jusqu'à 90 % en gardant une haute résolution et qualité.",
  ],
  "اختر صورة، ثم وضع الضغط والجودة، واضغط «ضغط وحفظ الصورة الآن»": [
    "Choose an image, then the compression mode and quality, and tap «Compress and save image now»",
    "Elige una imagen, luego el modo de compresión y la calidad, y toca «Comprimir y guardar imagen ahora»",
    "Choisissez une image, puis le mode de compression et la qualité, et touchez «Compresser et enregistrer l'image»",
  ],
  "اختر صورة لضغطها": ["Choose an image to compress", "Elige una imagen para comprimir", "Choisissez une image à compresser"],
  "الملف الأصلي": ["Original file", "Archivo original", "Fichier original"],
  "الملف الأصلي:": ["Original file:", "Archivo original:", "Fichier original :"],
  "الصورة الأصلية": ["Original image", "Imagen original", "Image originale"],
  "إزالة الصور المختارة": ["Remove selected images", "Quitar imágenes seleccionadas", "Retirer les images sélectionnées"],
  "ضغط ذكي": ["Smart compression", "Compresión inteligente", "Compression intelligente"],
  "(موصى به)": ["(recommended)", "(recomendado)", "(recommandé)"],
  "توازن مثالي بين الحجم والجودة": [
    "Perfect balance between size and quality",
    "Equilibrio perfecto entre tamaño y calidad",
    "Équilibre parfait entre taille et qualité",
  ],
  "تقليل الحجم لأقل حد ممكن": [
    "Reduce size as much as possible",
    "Reducir el tamaño al mínimo posible",
    "Réduire la taille au minimum possible",
  ],
  "ضغط مخصص": ["Custom compression", "Compresión personalizada", "Compression personnalisée"],
  "تحكم يدوي بالنسبة والأبعاد": [
    "Manual control of ratio and dimensions",
    "Control manual de proporción y dimensiones",
    "Contrôle manuel du ratio et des dimensions",
  ],
  "إعدادات الضغط": ["Compression settings", "Ajustes de compresión", "Réglages de compression"],
  "الجودة": ["Quality", "Calidad", "Qualité"],
  "جودة الصورة والضغط:": ["Image quality and compression:", "Calidad y compresión de imagen:", "Qualité et compression d'image :"],
  "جودة الصورة والضغط": ["Image quality and compression", "Calidad y compresión de imagen", "Qualité et compression d'image"],
  "جودة الضغط:": ["Compression quality:", "Calidad de compresión:", "Qualité de compression :"],
  "نفس الصيغة": ["Same format", "Mismo formato", "Même format"],
  "صيغة الإخراج": ["Output format", "Formato de salida", "Format de sortie"],
  "صيغة الإخراج:": ["Output format:", "Formato de salida:", "Format de sortie :"],
  "اختر «مخصص» للتعديل": ["Choose «Custom» to edit", "Elige «Personalizado» para editar", "Choisissez «Personnalisé» pour modifier"],
  "تغيير الأبعاد": ["Resize", "Cambiar tamaño", "Redimensionner"],
  "الأصلي": ["Original", "Original", "Original"],
  "2400px كحد أقصى": ["2400px max", "2400px máximo", "2400px max"],
  "2048px كحد أقصى": ["2048px max", "2048px máximo", "2048px max"],
  "1600px كحد أقصى": ["1600px max", "1600px máximo", "1600px max"],
  "1200px كحد أقصى": ["1200px max", "1200px máximo", "1200px max"],
  "800px كحد أقصى": ["800px max", "800px máximo", "800px max"],
  "الحجم الأصلي:": ["Original size:", "Tamaño original:", "Taille originale :"],
  "الحجم المتوقع:": ["Expected size:", "Tamaño esperado:", "Taille prévue :"],
  "الحجم المتوقع بعد الضغط:": [
    "Expected size after compression:",
    "Tamaño esperado tras comprimir:",
    "Taille prévue après compression :",
  ],
  "الحجم قبل:": ["Size before:", "Tamaño antes:", "Taille avant :"],
  "بعد": ["After", "Después", "Après"],
  "قبل": ["Before", "Antes", "Avant"],
  "(توفير": ["(saving", "(ahorro", "(économie"],
  "توفير": ["saving", "ahorro", "économie"],
  "٪ من المساحة": ["% of the size", "% del tamaño", "% de la taille"],
  "٪)": ["%)", "%)", "%)"],
  "جارٍ الحساب…": ["Calculating…", "Calculando…", "Calcul…"],
  "ضغط وحفظ الصورة الآن": [
    "Compress and save image now",
    "Comprimir y guardar imagen ahora",
    "Compresser et enregistrer l'image",
  ],
  "جارٍ الضغط…": ["Compressing…", "Comprimiendo…", "Compression…"],
  "عمليات الضغط الأخيرة": ["Recent compressions", "Compresiones recientes", "Compressions récentes"],
  "تعذّر ضغط الصورة. جرّب صورة أخرى.": [
    "Could not compress the image. Try another image.",
    "No se pudo comprimir la imagen. Prueba otra imagen.",
    "Impossible de compresser l'image. Essayez une autre image.",
  ],
  "اختر صورًا لتحويلها": ["Choose images to convert", "Elige imágenes para convertir", "Choisissez des images à convertir"],
  "اختر صورًا إضافية": ["Choose more images", "Elige más imágenes", "Choisissez d'autres images"],
  "إضافة صور": ["Add images", "Añadir imágenes", "Ajouter des images"],
  "صور محددة": ["images selected", "imágenes seleccionadas", "images sélectionnées"],
  "تحويل وحفظ الصور": ["Convert and save images", "Convertir y guardar imágenes", "Convertir et enregistrer les images"],
  "JPG وPNG وWEBP — تتم المعالجة على جهازك": [
    "JPG, PNG and WEBP — processed on your device",
    "JPG, PNG y WEBP — se procesa en tu dispositivo",
    "JPG, PNG et WEBP — traité sur votre appareil",
  ],
  "حفظ في: أدواتي / الصور المحولة": [
    "Save to: My Tools / Converted images",
    "Guardar en: Mis herramientas / Imágenes convertidas",
    "Enregistrer dans : Mes outils / Images converties",
  ],
  "تعذّر تحويل الصور. جرّب صورًا أخرى.": [
    "Could not convert the images. Try other images.",
    "No se pudieron convertir las imágenes. Prueba otras imágenes.",
    "Impossible de convertir les images. Essayez d'autres images.",
  ],

  // --------------------------------------------------------------- scanner
  "امسح مستندًا": ["Scan a document", "Escanear un documento", "Scanner un document"],
  "وجّه الكاميرا نحو المستند بالكامل داخل الإطار، ثم التقط الصفحة.": [
    "Point the camera at the whole document inside the frame, then capture the page.",
    "Apunta la cámara a todo el documento dentro del marco y captura la página.",
    "Pointez l'appareil photo vers tout le document dans le cadre, puis capturez la page.",
  ],
  "وجّه الكاميرا نحو المستند بالكامل": [
    "Point the camera at the whole document",
    "Apunta la cámara a todo el documento",
    "Pointez l'appareil photo vers tout le document",
  ],
  "إطار المسح": ["Scan frame", "Marco de escaneo", "Cadre de scan"],
  "وضع المسح": ["Scan mode", "Modo de escaneo", "Mode de scan"],
  "وضع": ["Mode", "Modo", "Mode"],
  "ملون": ["Color", "Color", "Couleur"],
  "أبيض وأسود": ["Black & white", "Blanco y negro", "Noir et blanc"],
  "أبيض/أسود": ["Black/white", "Blanco/negro", "Noir/blanc"],
  "بطاقة هوية": ["ID card", "Tarjeta de identidad", "Carte d'identité"],
  "تلقائي": ["Automatic", "Automático", "Automatique"],
  "فلتر": ["Filter", "Filtro", "Filtre"],
  "فتح الكاميرا المباشرة": ["Open live camera", "Abrir cámara en vivo", "Ouvrir l'appareil photo en direct"],
  "فتح الكاميرا": ["Open camera", "Abrir cámara", "Ouvrir l'appareil photo"],
  "كاميرا الهاتف": ["Phone camera", "Cámara del teléfono", "Appareil photo du téléphone"],
  "التقط صورة بالكاميرا": ["Take a photo with the camera", "Haz una foto con la cámara", "Prenez une photo avec l'appareil photo"],
  "اختر صورًا من المعرض": ["Choose images from the gallery", "Elige imágenes de la galería", "Choisissez des images de la galerie"],
  "من المعرض": ["From gallery", "Desde la galería", "Depuis la galerie"],
  "معاينة الكاميرا": ["Camera preview", "Vista previa de la cámara", "Aperçu de l'appareil photo"],
  "تشغيل أو إطفاء الفلاش": ["Turn flash on or off", "Encender o apagar el flash", "Allumer ou éteindre le flash"],
  "الفلاش غير متاح على هذه الكاميرا": [
    "Flash is not available on this camera",
    "El flash no está disponible en esta cámara",
    "Le flash n'est pas disponible sur cet appareil photo",
  ],
  "تعذّر فتح الكاميرا المباشرة هنا. استخدم زر «الكاميرا» لالتقاط صورة، أو اختر من المعرض.": [
    "The live camera could not be opened here. Use the «Camera» button to take a photo, or choose from the gallery.",
    "No se pudo abrir la cámara en vivo aquí. Usa el botón «Cámara» para hacer una foto o elige desde la galería.",
    "L'appareil photo en direct n'a pas pu s'ouvrir ici. Utilisez le bouton «Appareil photo» pour prendre une photo, ou choisissez depuis la galerie.",
  ],
  "التقاط صفحة": ["Capture page", "Capturar página", "Capturer la page"],
  "تم التقاط الصفحة": ["Page captured", "Página capturada", "Page capturée"],
  "لا صفحات بعد": ["No pages yet", "Aún no hay páginas", "Aucune page pour le moment"],
  "الصفحات (": ["Pages (", "Páginas (", "Pages ("],
  "صفحة ممسوحة": ["Scanned page", "Página escaneada", "Page scannée"],
  "تدوير الصفحة": ["Rotate page", "Girar página", "Pivoter la page"],
  "حذف الصفحة": ["Delete page", "Eliminar página", "Supprimer la page"],
  "نقل الصفحة": ["Move page", "Mover página", "Déplacer la page"],
  "حفظ PDF (": ["Save PDF (", "Guardar PDF (", "Enregistrer le PDF ("],
  "صفحة)": ["pages)", "páginas)", "pages)"],
  "حفظ المسح كملف PDF": ["Save scan as PDF", "Guardar escaneo como PDF", "Enregistrer le scan en PDF"],
  "جارٍ الحفظ…": ["Saving…", "Guardando…", "Enregistrement…"],
  "تعذّرت قراءة الصورة. جرّب صورة أخرى.": [
    "The image could not be read. Try another image.",
    "No se pudo leer la imagen. Prueba otra imagen.",
    "L'image n'a pas pu être lue. Essayez une autre image.",
  ],
  "تعذّر إنشاء PDF من المسح.": [
    "Could not create a PDF from the scan.",
    "No se pudo crear un PDF desde el escaneo.",
    "Impossible de créer un PDF depuis le scan.",
  ],
  "100٪ على جهازك • لا يُرسَل أي شيء": [
    "100% on your device • nothing is sent",
    "100% en tu dispositivo • no se envía nada",
    "100 % sur votre appareil • rien n'est envoyé",
  ],
  "وجّه الكاميرا نحو الورقة أو البطاقة، وسيتم كشف إطارها وقصّها تلقائيًا.": [
    "Point the camera at the sheet or card; its frame will be detected and cropped automatically.",
    "Apunta la cámara a la hoja o tarjeta; su marco se detectará y recortará automáticamente.",
    "Pointez l'appareil photo vers la feuille ou la carte ; son cadre sera détecté et recadré automatiquement.",
  ],
  "وجّه الكاميرا نحو الورقة أو البطاقة": [
    "Point the camera at the sheet or card",
    "Apunta la cámara a la hoja o tarjeta",
    "Pointez l'appareil photo vers la feuille ou la carte",
  ],
  "جارٍ كشف حواف الورقة…": [
    "Detecting sheet edges…",
    "Detectando los bordes de la hoja…",
    "Détection des bords de la feuille…",
  ],
  "جارٍ إنشاء PDF…": ["Creating PDF…", "Creando PDF…", "Création du PDF…"],
  "جارٍ إنشاء الصور…": ["Creating images…", "Creando imágenes…", "Création des images…"],
  "تعذّر إنشاء صور المسح.": [
    "Could not create the scan images.",
    "No se pudieron crear las imágenes del escaneo.",
    "Impossible de créer les images du scan.",
  ],
  "تعديل إطار المسح": ["Adjust scan frame", "Ajustar el marco de escaneo", "Ajuster le cadre de scan"],
  "حدّد إطار الورقة": ["Set the sheet frame", "Define el marco de la hoja", "Définissez le cadre de la feuille"],
  "تم كشف الحواف تلقائيًا. اسحب الزوايا إن احتجت تعديلًا، وستظهر الورقة فقط في النتيجة.": [
    "Edges detected automatically. Drag the corners if needed; only the sheet will appear in the result.",
    "Bordes detectados automáticamente. Arrastra las esquinas si hace falta; solo la hoja aparecerá en el resultado.",
    "Bords détectés automatiquement. Faites glisser les coins si besoin ; seule la feuille apparaîtra dans le résultat.",
  ],
  "لم يتم كشف ورقة واضحة. اسحب الزوايا الأربع حتى تحيط بالورقة أو البطاقة.": [
    "No clear sheet was detected. Drag the four corners until they surround the sheet or card.",
    "No se detectó una hoja clara. Arrastra las cuatro esquinas hasta rodear la hoja o tarjeta.",
    "Aucune feuille claire détectée. Faites glisser les quatre coins jusqu'à entourer la feuille ou la carte.",
  ],
  "زاوية الإطار": ["Frame corner", "Esquina del marco", "Coin du cadre"],
  "كشف تلقائي": ["Auto detect", "Detección automática", "Détection automatique"],
  "الإطار كاملًا": ["Full frame", "Marco completo", "Cadre complet"],
  "تعديل الألوان": ["Adjust colours", "Ajustar colores", "Ajuster les couleurs"],
  "وضع الألوان": ["Colour mode", "Modo de color", "Mode couleur"],
  "ملون محسّن": ["Enhanced colour", "Color mejorado", "Couleur améliorée"],
  "رمادي": ["Grey", "Gris", "Gris"],
  "أصلية": ["Original", "Original", "Originale"],
  "ألوان": ["Colours", "Colores", "Couleurs"],
  "معاينة الورقة بعد القص": [
    "Preview of the sheet after cropping",
    "Vista previa de la hoja tras el recorte",
    "Aperçu de la feuille après recadrage",
  ],
  "تأكيد القص": ["Confirm crop", "Confirmar recorte", "Confirmer le recadrage"],
  "تم كشف إطار الورقة تلقائيًا": [
    "Sheet frame detected automatically",
    "Marco de la hoja detectado automáticamente",
    "Cadre de la feuille détecté automatiquement",
  ],
  "لم يتم العثور على ورقة واضحة، عدّل الإطار يدويًا": [
    "No clear sheet found; adjust the frame manually",
    "No se encontró una hoja clara; ajusta el marco manualmente",
    "Aucune feuille claire trouvée ; ajustez le cadre manuellement",
  ],
  "الإطار غير صالح، حرّك الزوايا حتى تحيط بالورقة": [
    "Invalid frame; move the corners until they surround the sheet",
    "Marco no válido; mueve las esquinas hasta rodear la hoja",
    "Cadre invalide ; déplacez les coins jusqu'à entourer la feuille",
  ],
  "تم قص الورقة": ["Sheet cropped", "Hoja recortada", "Feuille recadrée"],
  "تعديل إطار الصفحة": ["Adjust page frame", "Ajustar el marco de la página", "Ajuster le cadre de la page"],
  "الإطار": ["Frame", "Marco", "Cadre"],
  "حفظ كصور": ["Save as images", "Guardar como imágenes", "Enregistrer en images"],

  // ------------------------------------------------------------------- QR
  "تعذّر فتح الكاميرا هنا. اختر صورة فيها رمز QR من المعرض بدلًا من ذلك.": [
    "The camera could not be opened here. Choose an image with a QR code from the gallery instead.",
    "No se pudo abrir la cámara aquí. Elige en su lugar una imagen con un código QR de la galería.",
    "L'appareil photo n'a pas pu s'ouvrir ici. Choisissez plutôt une image avec un code QR depuis la galerie.",
  ],
  "اختر صورة فيها رمز QR": [
    "Choose an image with a QR code",
    "Elige una imagen con un código QR",
    "Choisissez une image avec un code QR",
  ],
  "لم يتم العثور على رمز QR في هذه الصورة. جرّب صورة أوضح.": [
    "No QR code found in this image. Try a clearer image.",
    "No se encontró ningún código QR en esta imagen. Prueba una imagen más clara.",
    "Aucun code QR trouvé dans cette image. Essayez une image plus nette.",
  ],
  "تعذّرت قراءة الصورة.": ["The image could not be read.", "No se pudo leer la imagen.", "L'image n'a pas pu être lue."],
  "إطار مسح QR": ["QR scan frame", "Marco de escaneo QR", "Cadre de scan QR"],
  "ضع رمز QR داخل الإطار للمسح الضوئي، أو اختر صورة من المعرض.": [
    "Place the QR code inside the frame to scan it, or choose an image from the gallery.",
    "Coloca el código QR dentro del marco para escanearlo, o elige una imagen de la galería.",
    "Placez le code QR dans le cadre pour le scanner, ou choisissez une image de la galerie.",
  ],
  "إيقاف الكاميرا": ["Stop camera", "Detener cámara", "Arrêter l'appareil photo"],
  "مسح بالكاميرا": ["Scan with camera", "Escanear con la cámara", "Scanner avec l'appareil photo"],
  "من صورة": ["From image", "Desde imagen", "Depuis une image"],
  "تم اكتشاف رمز QR": ["QR code detected", "Código QR detectado", "Code QR détecté"],
  "نتيجة المسح": ["Scan result", "Resultado del escaneo", "Résultat du scan"],
  "فتح الرابط": ["Open link", "Abrir enlace", "Ouvrir le lien"],
  "تم نسخ النص": ["Text copied", "Texto copiado", "Texte copié"],
  "تم نسخ النص للمشاركة": ["Text copied for sharing", "Texto copiado para compartir", "Texte copié pour le partage"],
  "أدواتي - مسح سريع": ["My Tools - Quick scan", "Mis herramientas - Escaneo rápido", "Mes outils - Scan rapide"],
  "سجل المسح": ["Scan history", "Historial de escaneos", "Historique des scans"],
  "السجل": ["History", "Historial", "Historique"],
  "مسح السجل": ["Clear history", "Borrar historial", "Effacer l'historique"],
  "تم مسح سجل QR": ["QR history cleared", "Historial QR borrado", "Historique QR effacé"],
  "لا رموز ممسوحة بعد. ستظهر هنا بعد أول مسح.": [
    "No scanned codes yet. They will appear here after the first scan.",
    "Aún no hay códigos escaneados. Aparecerán aquí tras el primer escaneo.",
    "Aucun code scanné pour le moment. Ils apparaîtront ici après le premier scan.",
  ],
  "تعذّر تحميل محرك QR": ["Could not load the QR engine", "No se pudo cargar el motor QR", "Impossible de charger le moteur QR"],
  "تعذّر تحميل محرك QR. تحقق من الاتصال وحاول مجددًا.": [
    "Could not load the QR engine. Check your connection and try again.",
    "No se pudo cargar el motor QR. Comprueba tu conexión e inténtalo de nuevo.",
    "Impossible de charger le moteur QR. Vérifiez votre connexion et réessayez.",
  ],

  // ------------------------------------------------------------- tool screen
  "أداة غير معروفة": ["Unknown tool", "Herramienta desconocida", "Outil inconnu"],
  "افتح الملف": ["Open the file", "Abrir el archivo", "Ouvrir le fichier"],
  "افتح في المحرر": ["Open in editor", "Abrir en el editor", "Ouvrir dans l'éditeur"],
  "فتح في المحرر": ["Open in editor", "Abrir en el editor", "Ouvrir dans l'éditeur"],
  "ابدأ الكتابة والتوقيع": ["Start writing and signing", "Empezar a escribir y firmar", "Commencer à écrire et signer"],
  "اختر ملفًا": ["Choose a file", "Elige un archivo", "Choisissez un fichier"],
  "إضافة ملفات أخرى": ["Add more files", "Añadir más archivos", "Ajouter d'autres fichiers"],
  "الصيغة الجديدة": ["New format", "Formato nuevo", "Nouveau format"],
  "جارٍ فتح الملف…": ["Opening file…", "Abriendo archivo…", "Ouverture du fichier…"],
  "تعذّر فتح هذا PDF.": ["This PDF could not be opened.", "No se pudo abrir este PDF.", "Ce PDF n'a pas pu être ouvert."],
  "تعذّر إنشاء PDF الجديد.": ["Could not create the new PDF.", "No se pudo crear el nuevo PDF.", "Impossible de créer le nouveau PDF."],
  "اختر ملفًا آخر": ["Choose another file", "Elige otro archivo", "Choisissez un autre fichier"],
  "جارٍ تحميل الصفحات…": ["Loading pages…", "Cargando páginas…", "Chargement des pages…"],
  "حذفت كل الصفحات. اختر ملفًا آخر للبدء من جديد.": [
    "You deleted all pages. Choose another file to start again.",
    "Eliminaste todas las páginas. Elige otro archivo para empezar de nuevo.",
    "Vous avez supprimé toutes les pages. Choisissez un autre fichier pour recommencer.",
  ],
  "جودة الصورة": ["Image quality", "Calidad de imagen", "Qualité d'image"],
  "جودة الضغط": ["Compression quality", "Calidad de compresión", "Qualité de compression"],
  "مستوى الضغط": ["Compression level", "Nivel de compresión", "Niveau de compression"],
  "عادية": ["Normal", "Normal", "Normale"],
  "عالية": ["High", "Alta", "Haute"],
  "فائقة": ["Ultra", "Ultra", "Ultra"],
  "متوازن (موصى به)": ["Balanced (recommended)", "Equilibrado (recomendado)", "Équilibré (recommandé)"],
  "حجم الصفحة": ["Page size", "Tamaño de página", "Taille de page"],
  "على مقاس الصورة": ["Fit to image", "Ajustado a la imagen", "Adapté à l'image"],
  "أقصى عرض/ارتفاع": ["Max width/height", "Ancho/alto máximo", "Largeur/hauteur max"],
  "أقصى أبعاد": ["Max dimensions", "Dimensiones máximas", "Dimensions max"],
  "جودة الصور": ["Image quality", "Calidad de imágenes", "Qualité des images"],
  "صيغة الصور": ["Image format", "Formato de imagen", "Format d'image"],
  "هذا PDF مضغوط أصلًا؛ الضغط لن يصغّر حجمه أكثر.": [
    "This PDF is already compressed; compression will not make it smaller.",
    "Este PDF ya está comprimido; la compresión no lo reducirá más.",
    "Ce PDF est déjà compressé ; la compression ne le réduira pas davantage.",
  ],
  "لا يوجد نص قابل للاستخراج في هذا PDF (قد يكون صورًا ممسوحة). جرّب أداة OCR.": [
    "There is no extractable text in this PDF (it may be scanned images). Try the OCR tool.",
    "No hay texto extraíble en este PDF (pueden ser imágenes escaneadas). Prueba la herramienta OCR.",
    "Il n'y a aucun texte extractible dans ce PDF (ce sont peut-être des images scannées). Essayez l'outil OCR.",
  ],
  "(صفحة بدون نص قابل للاستخراج — قد تكون صورة ممسوحة)": [
    "(Page with no extractable text — it may be a scanned image)",
    "(Página sin texto extraíble — puede ser una imagen escaneada)",
    "(Page sans texte extractible — c'est peut-être une image scannée)",
  ],
  "تعذّر قراءة الشرائح من هذا الملف.": [
    "Could not read the slides from this file.",
    "No se pudieron leer las diapositivas de este archivo.",
    "Impossible de lire les diapositives de ce fichier.",
  ],
  "تعذّر فتح هذا الملف للتحرير.": [
    "This file could not be opened for editing.",
    "Este archivo no se pudo abrir para editar.",
    "Ce fichier n'a pas pu être ouvert pour modification.",
  ],
  "جارٍ تحميل محرك OCR (مرة واحدة فقط)…": [
    "Loading OCR engine (once only)…",
    "Cargando motor OCR (solo una vez)…",
    "Chargement du moteur OCR (une seule fois)…",
  ],
  "جارٍ تحميل بيانات اللغة (مرة واحدة فقط)…": [
    "Loading language data (once only)…",
    "Cargando datos de idioma (solo una vez)…",
    "Chargement des données de langue (une seule fois)…",
  ],
  "جارٍ قراءة النص…": ["Reading text…", "Leyendo texto…", "Lecture du texte…"],
  "جارٍ القراءة…": ["Reading…", "Leyendo…", "Lecture…"],
  "لم يتم العثور على نص واضح في الصورة. جرّب صورة أوضح أو لغة أخرى.": [
    "No clear text found in the image. Try a clearer image or another language.",
    "No se encontró texto claro en la imagen. Prueba una imagen más clara u otro idioma.",
    "Aucun texte clair trouvé dans l'image. Essayez une image plus nette ou une autre langue.",
  ],
  "تعذّر استخراج النص.": ["Could not extract the text.", "No se pudo extraer el texto.", "Impossible d'extraire le texte."],
  "الصورة المختارة": ["Selected image", "Imagen seleccionada", "Image sélectionnée"],
  "اختر صورة أخرى": ["Choose another image", "Elige otra imagen", "Choisissez une autre image"],
  "استخرج النص": ["Extract text", "Extraer texto", "Extraire le texte"],
  "النص المستخرج": ["Extracted text", "Texto extraído", "Texte extrait"],
  "النص المستخرج (قابل للتحرير)": [
    "Extracted text (editable)",
    "Texto extraído (editable)",
    "Texte extrait (modifiable)",
  ],
  "نص مستخرج": ["Extracted text", "Texto extraído", "Texte extrait"],
  "حفظ TXT": ["Save TXT", "Guardar TXT", "Enregistrer TXT"],
  "لغة النص": ["Text language", "Idioma del texto", "Langue du texte"],
  "العربية": ["Arabic", "Árabe", "Arabe"],
  "العربية + English": ["Arabic + English", "Árabe + English", "Arabe + English"],
  "العربية + Français": ["Arabic + Français", "Árabe + Français", "Arabe + Français"],
  "الصورة تُعالج على جهازك ولا تُرفع؛ محرك OCR وبيانات اللغة يُحمَّلان مرة واحدة عند أول استعمال.": [
    "The image is processed on your device and never uploaded; the OCR engine and language data are downloaded once on first use.",
    "La imagen se procesa en tu dispositivo y nunca se sube; el motor OCR y los datos de idioma se descargan una vez en el primer uso.",
    "L'image est traitée sur votre appareil et jamais envoyée ; le moteur OCR et les données de langue sont téléchargés une fois à la première utilisation.",
  ],
  "تم الحفظ في «ملفاتي» وبدأ التنزيل": [
    "Saved to «My files» and download started",
    "Guardado en «Mis archivos» y descarga iniciada",
    "Enregistré dans «Mes fichiers», téléchargement lancé",
  ],
  "تعذّر تحميل محرك OCR": ["Could not load the OCR engine", "No se pudo cargar el motor OCR", "Impossible de charger le moteur OCR"],
  "تعذّر تحميل محرك OCR — تحقق من الاتصال بالإنترنت (يُحمَّل مرة واحدة فقط)": [
    "Could not load the OCR engine — check your internet connection (downloaded once only)",
    "No se pudo cargar el motor OCR — comprueba tu conexión a internet (se descarga solo una vez)",
    "Impossible de charger le moteur OCR — vérifiez votre connexion internet (téléchargé une seule fois)",
  ],
  "تعذّر تحميل محرك PDF": ["Could not load the PDF engine", "No se pudo cargar el motor PDF", "Impossible de charger le moteur PDF"],
  "تعذّر تحميل محرك PDF — تحقق من الاتصال بالإنترنت (يُحمَّل مرة واحدة فقط، وملفاتك تبقى على جهازك)": [
    "Could not load the PDF engine — check your internet connection (downloaded once only, and your files stay on your device)",
    "No se pudo cargar el motor PDF — comprueba tu conexión a internet (se descarga solo una vez y tus archivos permanecen en tu dispositivo)",
    "Impossible de charger le moteur PDF — vérifiez votre connexion internet (téléchargé une seule fois, et vos fichiers restent sur votre appareil)",
  ],

  // --------------------------------------------------------------- viewer
  "لا يمكن معاينة هذه الصيغة هنا، لكن يمكنك تنزيل الملف.": [
    "This format cannot be previewed here, but you can download the file.",
    "Este formato no se puede previsualizar aquí, pero puedes descargar el archivo.",
    "Ce format ne peut pas être prévisualisé ici, mais vous pouvez télécharger le fichier.",
  ],
  "تعذّرت معاينة هذا الملف. قد تكون الصيغة غير مدعومة أو الملف تالفًا.": [
    "This file could not be previewed. The format may be unsupported or the file damaged.",
    "Este archivo no se pudo previsualizar. El formato puede no ser compatible o el archivo estar dañado.",
    "Ce fichier n'a pas pu être prévisualisé. Le format n'est peut-être pas pris en charge ou le fichier est endommagé.",
  ],
  "تعذّر فتح الملف في المحرر.": [
    "Could not open the file in the editor.",
    "No se pudo abrir el archivo en el editor.",
    "Impossible d'ouvrir le fichier dans l'éditeur.",
  ],
  "تنزيل الملف": ["Download file", "Descargar archivo", "Télécharger le fichier"],
  "صفحات PDF": ["PDF pages", "Páginas PDF", "Pages PDF"],
  "ورقة": ["Sheet", "Hoja", "Feuille"],
  "تحرير": ["Edit", "Editar", "Modifier"],
  "كتابة وتوقيع": ["Write & sign", "Escribir y firmar", "Écrire et signer"],
  "يُعرض أول 300 سطر فقط في المعاينة.": [
    "Only the first 300 lines are shown in the preview.",
    "Solo se muestran las primeras 300 líneas en la vista previa.",
    "Seules les 300 premières lignes sont affichées dans l'aperçu.",
  ],
  "نص": ["Text", "Texto", "Texte"],
  "صوتي": ["Audio", "Audio", "Audio"],
  "مضغوط": ["Compressed", "Comprimido", "Compressé"],

  // --------------------------------------------------------------- editor
  "محرر المستندات": ["Document editor", "Editor de documentos", "Éditeur de documents"],
  "عنوان المستند": ["Document title", "Título del documento", "Titre du document"],
  "أدوات التنسيق": ["Formatting tools", "Herramientas de formato", "Outils de mise en forme"],
  "عريض": ["Bold", "Negrita", "Gras"],
  "مائل": ["Italic", "Cursiva", "Italique"],
  "تسطير": ["Underline", "Subrayado", "Souligné"],
  "عنوان كبير": ["Large heading", "Título grande", "Grand titre"],
  "عنوان": ["Heading", "Título", "Titre"],
  "فقرة عادية": ["Normal paragraph", "Párrafo normal", "Paragraphe normal"],
  "قائمة نقطية": ["Bulleted list", "Lista con viñetas", "Liste à puces"],
  "قائمة مرقمة": ["Numbered list", "Lista numerada", "Liste numérotée"],
  "محاذاة لليمين": ["Align right", "Alinear a la derecha", "Aligner à droite"],
  "توسيط": ["Center", "Centrar", "Centrer"],
  "محاذاة لليسار": ["Align left", "Alinear a la izquierda", "Aligner à gauche"],
  "ضبط": ["Justify", "Justificar", "Justifier"],
  "لون النص": ["Text color", "Color del texto", "Couleur du texte"],
  "اختر لون النص": ["Choose text color", "Elige el color del texto", "Choisissez la couleur du texte"],
  "إدراج صورة": ["Insert image", "Insertar imagen", "Insérer une image"],
  "اختر صورة للإدراج": ["Choose an image to insert", "Elige una imagen para insertar", "Choisissez une image à insérer"],
  "اتجاه النص": ["Text direction", "Dirección del texto", "Direction du texte"],
  "عربي": ["Arabic", "Árabe", "Arabe"],
  "تراجع": ["Undo", "Deshacer", "Annuler"],
  "إعادة": ["Redo", "Rehacer", "Rétablir"],
  "نص المستند": ["Document text", "Texto del documento", "Texte du document"],
  "اكتب هنا… Écrivez ici…": ["Write here… Écrivez ici…", "Escribe aquí… Écrivez ici…", "Écrivez ici…"],
  "حفظ PDF": ["Save PDF", "Guardar PDF", "Enregistrer PDF"],
  "حفظ Word": ["Save Word", "Guardar Word", "Enregistrer Word"],
  "حفظ نص": ["Save text", "Guardar texto", "Enregistrer le texte"],
  "يُحفظ المستند في «ملفاتي» ويُنزَّل إلى جهازك.": [
    "The document is saved to «My files» and downloaded to your device.",
    "El documento se guarda en «Mis archivos» y se descarga a tu dispositivo.",
    "Le document est enregistré dans «Mes fichiers» et téléchargé sur votre appareil.",
  ],
  "تم حفظ «": ["Saved «", "Guardado «", "Enregistré «"],
  "» في ملفاتي وبدأ التنزيل": [
    "» to My files and download started",
    "» en Mis archivos y descarga iniciada",
    "» dans Mes fichiers, téléchargement lancé",
  ],
  "تعذّر حفظ المستند. حاول مجددًا.": [
    "Could not save the document. Try again.",
    "No se pudo guardar el documento. Inténtalo de nuevo.",
    "Impossible d'enregistrer le document. Réessayez.",
  ],

  // ------------------------------------------------------------- annotate
  "تعذّر فتح الملف للكتابة عليه.": [
    "Could not open the file to write on it.",
    "No se pudo abrir el archivo para escribir en él.",
    "Impossible d'ouvrir le fichier pour écrire dessus.",
  ],
  "لم تكتب شيئًا بعد. ارسم أو اكتب أو وقّع أولًا.": [
    "You have not written anything yet. Draw, write or sign first.",
    "Aún no has escrito nada. Dibuja, escribe o firma primero.",
    "Vous n'avez encore rien écrit. Dessinez, écrivez ou signez d'abord.",
  ],
  "تعذّر حفظ النتيجة.": ["Could not save the result.", "No se pudo guardar el resultado.", "Impossible d'enregistrer le résultat."],
  "قلم": ["Pen", "Bolígrafo", "Stylo"],
  "تظليل": ["Highlight", "Resaltar", "Surligner"],
  "توقيع": ["Signature", "Firma", "Signature"],
  "اللون": ["Color", "Color", "Couleur"],
  "اختر اللون": ["Choose color", "Elige el color", "Choisissez la couleur"],
  "السمك": ["Thickness", "Grosor", "Épaisseur"],
  "حجم الخط": ["Font size", "Tamaño de fuente", "Taille de police"],
  "مسح": ["Erase", "Borrar", "Effacer"],
  "مسح الصفحة": ["Clear page", "Borrar página", "Effacer la page"],
  "اكتب النص…": ["Write the text…", "Escribe el texto…", "Écrivez le texte…"],
  "النص المراد إضافته": ["Text to add", "Texto a añadir", "Texte à ajouter"],
  "إلغاء النص": ["Cancel text", "Cancelar texto", "Annuler le texte"],
  "ضع النص": ["Place text", "Colocar texto", "Placer le texte"],
  "اضغط على المكان الذي تريد وضع النص فيه.": [
    "Tap where you want to place the text.",
    "Toca donde quieras colocar el texto.",
    "Touchez l'endroit où vous voulez placer le texte.",
  ],
  "اضغط على المكان الذي تريد وضع التوقيع فيه.": [
    "Tap where you want to place the signature.",
    "Toca donde quieras colocar la firma.",
    "Touchez l'endroit où vous voulez placer la signature.",
  ],
  "صفحة المستند": ["Document page", "Página del documento", "Page du document"],
  "طبقة الكتابة — ارسم أو اضغط لوضع نص": [
    "Writing layer — draw or tap to place text",
    "Capa de escritura — dibuja o toca para colocar texto",
    "Calque d'écriture — dessinez ou touchez pour placer du texte",
  ],
  "الصفحة السابقة": ["Previous page", "Página anterior", "Page précédente"],
  "الصفحة التالية": ["Next page", "Página siguiente", "Page suivante"],
  "حفظ PDF مع الكتابة": ["Save PDF with writing", "Guardar PDF con escritura", "Enregistrer le PDF avec l'écriture"],
  "حفظ الصورة مع الكتابة": ["Save image with writing", "Guardar imagen con escritura", "Enregistrer l'image avec l'écriture"],
  "ارسم توقيعك": ["Draw your signature", "Dibuja tu firma", "Dessinez votre signature"],
  "لوحة التوقيع — ارسم بإصبعك": [
    "Signature pad — draw with your finger",
    "Panel de firma — dibuja con el dedo",
    "Zone de signature — dessinez avec le doigt",
  ],
  "تغيير التوقيع": ["Change signature", "Cambiar firma", "Changer la signature"],
  "استعمل التوقيع": ["Use signature", "Usar firma", "Utiliser la signature"],

  // ------------------------------------------------------------- settings
  "حساب مميز (PRO)": ["Premium account (PRO)", "Cuenta premium (PRO)", "Compte premium (PRO)"],
  "إعدادات التطبيق": ["App settings", "Ajustes de la app", "Réglages de l'application"],
  "اللغة": ["Language", "Idioma", "Langue"],
  "واجهة عربية فقط": ["Arabic interface only", "Solo interfaz en árabe", "Interface en arabe uniquement"],
  "عناوين فرنسية تحت العربية": [
    "French subtitles under Arabic",
    "Subtítulos en francés bajo el árabe",
    "Sous-titres français sous l'arabe",
  ],
  "الوضع الداكن": ["Dark mode", "Modo oscuro", "Mode sombre"],
  "حسب نظام الجهاز": ["Follow device system", "Según el sistema del dispositivo", "Selon le système de l'appareil"],
  "مفعّل": ["On", "Activado", "Activé"],
  "معطّل": ["Off", "Desactivado", "Désactivé"],
  "مفعّلة": ["On", "Activadas", "Activées"],
  "غير مفعّلة": ["Off", "Desactivadas", "Désactivées"],
  "غير مفعّل": ["Off", "Desactivado", "Désactivé"],
  "محظورة من المتصفح": ["Blocked by the browser", "Bloqueadas por el navegador", "Bloquées par le navigateur"],
  "غير مدعومة هنا": ["Not supported here", "No compatible aquí", "Non pris en charge ici"],
  "الإشعارات غير مدعومة في هذا المتصفح": [
    "Notifications are not supported in this browser",
    "Las notificaciones no son compatibles con este navegador",
    "Les notifications ne sont pas prises en charge dans ce navigateur",
  ],
  "لإيقاف الإشعارات، عطّلها من إعدادات المتصفح لهذا الموقع": [
    "To turn off notifications, disable them in the browser settings for this site",
    "Para desactivar las notificaciones, desactívalas en los ajustes del navegador para este sitio",
    "Pour désactiver les notifications, désactivez-les dans les réglages du navigateur pour ce site",
  ],
  "الإشعارات مفعّلة. سنعلمك عند اكتمال العمليات الطويلة.": [
    "Notifications are on. We will let you know when long operations finish.",
    "Las notificaciones están activadas. Te avisaremos cuando terminen las operaciones largas.",
    "Les notifications sont activées. Nous vous préviendrons à la fin des opérations longues.",
  ],
  "تم تفعيل الإشعارات": ["Notifications enabled", "Notificaciones activadas", "Notifications activées"],
  "لم يتم منح إذن الإشعارات": [
    "Notification permission was not granted",
    "No se concedió permiso de notificaciones",
    "L'autorisation de notification n'a pas été accordée",
  ],
  "إدارة البيانات والتخزين": ["Data & storage management", "Gestión de datos y almacenamiento", "Gestion des données et du stockage"],
  "مساحة التخزين": ["Storage space", "Espacio de almacenamiento", "Espace de stockage"],
  "داخل التطبيق": ["inside the app", "en la app", "dans l'application"],
  "النسخ الاحتياطي": ["Backup", "Copia de seguridad", "Sauvegarde"],
  "تصدير ملفاتي ZIP أو استعادتها": [
    "Export My files as ZIP or restore them",
    "Exportar Mis archivos en ZIP o restaurarlos",
    "Exporter Mes fichiers en ZIP ou les restaurer",
  ],
  "مسح الملفات المؤقتة (كاش)": ["Clear temporary files (cache)", "Borrar archivos temporales (caché)", "Effacer les fichiers temporaires (cache)"],
  "استعمال المتصفح:": ["Browser usage:", "Uso del navegador:", "Utilisation du navigateur :"],
  "الحماية والخصوصية": ["Protection & privacy", "Protección y privacidad", "Protection et confidentialité"],
  "قفل التطبيق (رقم سري)": ["App lock (PIN)", "Bloqueo de la app (PIN)", "Verrouillage de l'app (code PIN)"],
  "سياسة الخصوصية والشروط": ["Privacy policy & terms", "Política de privacidad y condiciones", "Politique de confidentialité et conditions"],
  "عن التطبيق": ["About the app", "Acerca de la app", "À propos de l'application"],
  "تقييم التطبيق": ["Rate the app", "Valorar la app", "Évaluer l'application"],
  "قيّمته": ["You rated it", "Lo valoraste con", "Vous l'avez évalué"],
  "من 5": ["out of 5", "de 5", "sur 5"],
  "حول أدواتي": ["About My Tools", "Acerca de Mis herramientas", "À propos de Mes outils"],
  "الإصدار 2.0": ["Version 2.0", "Versión 2.0", "Version 2.0"],
  "(الإصدار 2.0)": ["(Version 2.0)", "(Versión 2.0)", "(Version 2.0)"],
  "قفل التطبيق": ["Lock the app", "Bloquear la app", "Verrouiller l'application"],
  "هذه الأرقام محسوبة من ملفاتك المحفوظة داخل التطبيق على هذا الجهاز فقط.": [
    "These numbers are calculated from your files saved inside the app on this device only.",
    "Estas cifras se calculan a partir de tus archivos guardados en la app en este dispositivo solamente.",
    "Ces chiffres sont calculés à partir de vos fichiers enregistrés dans l'application sur cet appareil uniquement.",
  ],
  "صدّر كل ملفاتك المحفوظة (": [
    "Export all your saved files (",
    "Exporta todos tus archivos guardados (",
    "Exportez tous vos fichiers enregistrés (",
  ],
  ") في ملف ZIP واحد، أو استعد نسخة سابقة.": [
    ") in one ZIP file, or restore a previous backup.",
    ") en un solo archivo ZIP, o restaura una copia anterior.",
    ") dans un seul fichier ZIP, ou restaurez une sauvegarde précédente.",
  ],
  "تصدير نسخة احتياطية ZIP": ["Export ZIP backup", "Exportar copia ZIP", "Exporter la sauvegarde ZIP"],
  "استعادة من ملف ZIP": ["Restore from ZIP file", "Restaurar desde archivo ZIP", "Restaurer depuis un fichier ZIP"],
  "اختر ملف النسخة الاحتياطية": ["Choose the backup file", "Elige el archivo de copia", "Choisissez le fichier de sauvegarde"],
  "لا ملفات محفوظة لنسخها احتياطيًا": [
    "No saved files to back up",
    "No hay archivos guardados para copiar",
    "Aucun fichier enregistré à sauvegarder",
  ],
  "بدأ تنزيل النسخة الاحتياطية": [
    "Backup download started",
    "Descarga de la copia iniciada",
    "Téléchargement de la sauvegarde lancé",
  ],
  "تمت استعادة": ["Restored", "Restaurados", "Restaurés"],
  "تعذّرت قراءة ملف النسخة الاحتياطية": [
    "The backup file could not be read",
    "No se pudo leer el archivo de copia",
    "Le fichier de sauvegarde n'a pas pu être lu",
  ],
  "مسح الملفات المؤقتة": ["Clear temporary files", "Borrar archivos temporales", "Effacer les fichiers temporaires"],
  "سيتم مسح ذاكرة المتصفح المؤقتة لهذا التطبيق وقائمة الأدوات المستعملة مؤخرًا. ملفاتك المحفوظة في «ملفاتي» لن تُمس.": [
    "The browser cache for this app and the recently used tools list will be cleared. Your files saved in «My files» will not be touched.",
    "Se borrará la caché del navegador para esta app y la lista de herramientas usadas recientemente. Tus archivos guardados en «Mis archivos» no se tocarán.",
    "Le cache du navigateur pour cette application et la liste des outils récemment utilisés seront effacés. Vos fichiers enregistrés dans «Mes fichiers» ne seront pas touchés.",
  ],
  "مسح الكاش": ["Clear cache", "Borrar caché", "Effacer le cache"],
  "تم مسح الملفات المؤقتة. ملفاتك المحفوظة لم تُمس.": [
    "Temporary files cleared. Your saved files were not touched.",
    "Archivos temporales borrados. Tus archivos guardados no se tocaron.",
    "Fichiers temporaires effacés. Vos fichiers enregistrés n'ont pas été touchés.",
  ],
  "لا ملفات مؤقتة لمسحها. ملفاتك المحفوظة لم تُمس.": [
    "No temporary files to clear. Your saved files were not touched.",
    "No hay archivos temporales que borrar. Tus archivos guardados no se tocaron.",
    "Aucun fichier temporaire à effacer. Vos fichiers enregistrés n'ont pas été touchés.",
  ],
  "القفل مفعّل. سيُطلب الرقم السري عند فتح التطبيق.": [
    "Lock is on. The PIN will be asked when opening the app.",
    "El bloqueo está activado. Se pedirá el PIN al abrir la app.",
    "Le verrouillage est activé. Le code PIN sera demandé à l'ouverture de l'application.",
  ],
  "قفل الآن": ["Lock now", "Bloquear ahora", "Verrouiller maintenant"],
  "إيقاف القفل": ["Turn off lock", "Desactivar bloqueo", "Désactiver le verrouillage"],
  "تم إيقاف قفل التطبيق": ["App lock turned off", "Bloqueo de la app desactivado", "Verrouillage de l'application désactivé"],
  "اختر رقمًا سريًا من 4 إلى 6 أرقام. سيُطلب عند كل فتح للتطبيق. احفظه جيدًا: لا يمكن استرجاعه.": [
    "Choose a PIN of 4 to 6 digits. It will be asked every time the app opens. Keep it safe: it cannot be recovered.",
    "Elige un PIN de 4 a 6 dígitos. Se pedirá cada vez que se abra la app. Guárdalo bien: no se puede recuperar.",
    "Choisissez un code PIN de 4 à 6 chiffres. Il sera demandé à chaque ouverture de l'application. Gardez-le précieusement : il ne peut pas être récupéré.",
  ],
  "الرقم السري": ["PIN", "PIN", "Code PIN"],
  "أدخل رقمًا سريًا من 4 إلى 6 أرقام.": [
    "Enter a PIN of 4 to 6 digits.",
    "Introduce un PIN de 4 a 6 dígitos.",
    "Entrez un code PIN de 4 à 6 chiffres.",
  ],
  "تفعيل القفل": ["Enable lock", "Activar bloqueo", "Activer le verrouillage"],
  "تم تفعيل قفل التطبيق": ["App lock enabled", "Bloqueo de la app activado", "Verrouillage de l'application activé"],
  "سياسة الخصوصية": ["Privacy policy", "Política de privacidad", "Politique de confidentialité"],
  "«أدواتي» يعالج ملفاتك على جهازك: التحويل والضغط والدمج والمسح واستخراج النص تتم داخل المتصفح، ولا تُرفع ملفاتك إلى أي خادم.": [
    "«My Tools» processes your files on your device: conversion, compression, merging, scanning and text extraction happen inside the browser, and your files are never uploaded to any server.",
    "«Mis herramientas» procesa tus archivos en tu dispositivo: la conversión, compresión, combinación, escaneo y extracción de texto ocurren en el navegador, y tus archivos nunca se suben a ningún servidor.",
    "«Mes outils» traite vos fichiers sur votre appareil : conversion, compression, fusion, scan et extraction de texte se font dans le navigateur, et vos fichiers ne sont jamais envoyés sur un serveur.",
  ],
  "ملفاتك المحفوظة تبقى في ذاكرة المتصفح على هذا الجهاز (IndexedDB) حتى تحذفها نهائيًا بنفسك من «سلة المحذوفات».": [
    "Your saved files stay in the browser storage on this device (IndexedDB) until you delete them permanently yourself from the «Trash».",
    "Tus archivos guardados permanecen en el almacenamiento del navegador en este dispositivo (IndexedDB) hasta que los elimines definitivamente desde la «Papelera».",
    "Vos fichiers enregistrés restent dans le stockage du navigateur sur cet appareil (IndexedDB) jusqu'à ce que vous les supprimiez définitivement depuis la «Corbeille».",
  ],
  "محركات PDF وOCR وQR تُحمَّل مرة واحدة عند أول استعمال من شبكة توصيل المحتوى، لكن ملفاتك نفسها لا تغادر الجهاز أبدًا.": [
    "The PDF, OCR and QR engines are downloaded once on first use from a content delivery network, but your files themselves never leave the device.",
    "Los motores PDF, OCR y QR se descargan una vez en el primer uso desde una red de distribución de contenido, pero tus archivos nunca salen del dispositivo.",
    "Les moteurs PDF, OCR et QR sont téléchargés une fois à la première utilisation depuis un réseau de diffusion de contenu, mais vos fichiers eux-mêmes ne quittent jamais l'appareil.",
  ],
  "لا حسابات، لا تتبّع، لا إعلانات.": [
    "No accounts, no tracking, no ads.",
    "Sin cuentas, sin rastreo, sin anuncios.",
    "Aucun compte, aucun suivi, aucune publicité.",
  ],
  "كيف تجد «أدواتي»؟": ["How do you find «My Tools»?", "¿Qué te parece «Mis herramientas»?", "Comment trouvez-vous «Mes outils» ?"],
  "تقييم": ["Rate", "Valoración", "Évaluation"],
  "شكرًا على تقييمك!": ["Thanks for your rating!", "¡Gracias por tu valoración!", "Merci pour votre évaluation !"],
  "مدير ملفات، ماسح مستندات، محول ملفات، أدوات PDF، ضاغط ومحول صور، قارئ QR، استخراج نص OCR، وتحرير وتوقيع — كلها على جهازك دون رفع أي ملف.": [
    "File manager, document scanner, file converter, PDF tools, image compressor and converter, QR reader, OCR text extraction, editing and signing — all on your device without uploading any file.",
    "Gestor de archivos, escáner de documentos, conversor de archivos, herramientas PDF, compresor y conversor de imágenes, lector QR, extracción de texto OCR, edición y firma — todo en tu dispositivo sin subir ningún archivo.",
    "Gestionnaire de fichiers, scanner de documents, convertisseur de fichiers, outils PDF, compresseur et convertisseur d'images, lecteur QR, extraction de texte OCR, édition et signature — tout sur votre appareil sans envoyer aucun fichier.",
  ],

  // ------------------------------------------------------------ lock screen
  "أدخل الرقم السري لفتح التطبيق": [
    "Enter the PIN to open the app",
    "Introduce el PIN para abrir la app",
    "Entrez le code PIN pour ouvrir l'application",
  ],
  "الرقم السري غير صحيح. حاول مجددًا.": [
    "Incorrect PIN. Try again.",
    "PIN incorrecto. Inténtalo de nuevo.",
    "Code PIN incorrect. Réessayez.",
  ],

  // ------------------------------------------------------------------ misc
  "تعذّر قراءة الملف": ["Could not read the file", "No se pudo leer el archivo", "Impossible de lire le fichier"],
  "ملف Word غير صالح": ["Invalid Word file", "Archivo Word no válido", "Fichier Word invalide"],
  "هذا المتصفح لا يدعم فك ضغط الملفات": [
    "This browser does not support decompressing files",
    "Este navegador no admite descomprimir archivos",
    "Ce navigateur ne prend pas en charge la décompression de fichiers",
  ],
  "ملف مضغوط غير صالح": ["Invalid compressed file", "Archivo comprimido no válido", "Fichier compressé invalide"],
  "طريقة ضغط غير مدعومة في هذا الملف": [
    "Unsupported compression method in this file",
    "Método de compresión no compatible en este archivo",
    "Méthode de compression non prise en charge dans ce fichier",
  ],
  "تعذّر إنشاء الصورة": ["Could not create the image", "No se pudo crear la imagen", "Impossible de créer l'image"],
  "اليوم": ["Today", "Hoy", "Aujourd'hui"],
  "أمس": ["Yesterday", "Ayer", "Hier"],
  "قبل يومين": ["2 days ago", "Hace 2 días", "Il y a 2 jours"],
  "أيام": ["days", "días", "jours"],
  "عرض «": ["Show «", "Mostrar «", "Afficher «"],

  // ------------------------------------------------- cleanup / save to phone
  "عرض المزيد": ["Show more", "Mostrar más", "Afficher plus"],
  "يُعرض": ["Showing", "Mostrando", "Affichage de"],
  "حذف كل النسخ الزائدة": ["Delete all extra copies", "Eliminar todas las copias extra", "Supprimer toutes les copies en trop"],
  "حذف المحدد": ["Delete selected", "Eliminar seleccionados", "Supprimer la sélection"],
  "تحديد كل الزائدة": ["Select all extra copies", "Seleccionar todas las copias extra", "Sélectionner toutes les copies en trop"],
  "مجموعات الملفات المكررة": ["Duplicate file groups", "Grupos de archivos duplicados", "Groupes de fichiers en double"],
  "حذف هذه النسخة": ["Delete this copy", "Eliminar esta copia", "Supprimer cette copie"],
  "تبقى": ["Kept", "Se conserva", "Conservée"],
  "نفس الاسم والحجم في أكثر من مكان. النسخة الأولى في كل مجموعة هي التي تبقى عند حذف النسخ الزائدة، ويمكنك تحديد نسخ بعينها لحذفها.": ["Same name and size in more than one place. The first copy in each group is kept when deleting extra copies, and you can select specific copies to delete.", "Mismo nombre y tamaño en más de un lugar. La primera copia de cada grupo se conserva al eliminar las copias extra, y puedes seleccionar copias concretas para eliminar.", "Même nom et même taille à plusieurs endroits. La première copie de chaque groupe est conservée lors de la suppression des copies en trop, et vous pouvez sélectionner des copies précises à supprimer."],
  "نسخة أخرى في هذه المجموعة — يحذفها": ["more copies in this group — deleted by", "copias más en este grupo: las elimina", "autres copies dans ce groupe, supprimées par"],
  "تأكيد حذف الملفات المكررة": ["Confirm deleting duplicate files", "Confirmar la eliminación de duplicados", "Confirmer la suppression des doublons"],
  "ملف من الهاتف نهائيًا، وستتحرر مساحة": ["files from the phone permanently, freeing", "archivos del teléfono para siempre, liberando", "fichiers du téléphone définitivement, libérant"],
  "لا يمكن التراجع بعد الحذف.": ["This cannot be undone.", "No se puede deshacer.", "Cette action est irréversible."],
  "تنبيه: اخترت كل نسخ بعض الملفات، فلن تبقى منها أي نسخة.": ["Warning: you selected every copy of some files, so none will remain.", "Aviso: seleccionaste todas las copias de algunos archivos, no quedará ninguna.", "Attention : vous avez sélectionné toutes les copies de certains fichiers, il n'en restera aucune."],
  "الملفات التي ستُحذف": ["Files to be deleted", "Archivos que se eliminarán", "Fichiers à supprimer"],
  "ملف آخر": ["more files", "archivos más", "autres fichiers"],
  "وتحررت": ["and freed", "y se liberaron", "et libérés"],
  "حذف النسخ من الهاتف متاح داخل تطبيق أندرويد فقط.": ["Deleting copies from the phone is only available in the Android app.", "Eliminar copias del teléfono solo está disponible en la app de Android.", "La suppression des copies du téléphone n'est disponible que dans l'application Android."],
  "الحذف من الهاتف متاح داخل تطبيق أندرويد فقط": ["Deleting from the phone is only available in the Android app", "Eliminar del teléfono solo está disponible en la app de Android", "La suppression du téléphone n'est disponible que dans l'application Android"],
  "تعذّر حذف الملفات المكررة المحددة": ["Could not delete the selected duplicates", "No se pudieron eliminar los duplicados seleccionados", "Impossible de supprimer les doublons sélectionnés"],
  "نسخة، توفر": ["copies, freeing", "copias, liberando", "copies, libérant"],
  "حفظ على الهاتف": ["Save to phone", "Guardar en el teléfono", "Enregistrer sur le téléphone"],
  "الحفظ على الهاتف مع اختيار المكان": ["Save to phone and choose the location", "Guardar en el teléfono eligiendo el lugar", "Enregistrer sur le téléphone en choisissant l'emplacement"],
  "مشاركة خارجيًا": ["Share externally", "Compartir externamente", "Partager à l'extérieur"],
  "المشاركة خارجيًا عبر تطبيقات أخرى": ["Share externally via other apps", "Compartir externamente con otras apps", "Partager à l'extérieur via d'autres applications"],
  "حفظ النتيجة أو مشاركتها": ["Save or share the result", "Guardar o compartir el resultado", "Enregistrer ou partager le résultat"],
  "الحفظ في ملفاتي": ["Save in My files", "Guardar en Mis archivos", "Enregistrer dans Mes fichiers"],
  "في «ملفاتي» ✓": ["In «My files» ✓", "En «Mis archivos» ✓", "Dans «Mes fichiers» ✓"],
  "تم الحفظ في «ملفاتي»": ["Saved in «My files»", "Guardado en «Mis archivos»", "Enregistré dans «Mes fichiers»"],
  "تم الحفظ على الهاتف": ["Saved to the phone", "Guardado en el teléfono", "Enregistré sur le téléphone"],
  "حُفظ على الهاتف:": ["Saved to the phone:", "Guardado en el teléfono:", "Enregistré sur le téléphone :"],
  "ملفات على الهاتف في:": ["files to the phone in:", "archivos en el teléfono en:", "fichiers sur le téléphone dans :"],
  "حُفظت": ["Saved", "Guardados", "Enregistrés"],
  "اختر مكان الحفظ على الهاتف": ["Choose where to save on the phone", "Elige dónde guardar en el teléfono", "Choisissez où enregistrer sur le téléphone"],
  "أين تريد حفظ النتيجة؟": ["Where do you want to save the result?", "¿Dónde quieres guardar el resultado?", "Où voulez-vous enregistrer le résultat ?"],
  "مجلدات شائعة": ["Common folders", "Carpetas comunes", "Dossiers courants"],
  "أو اكتب مجلدًا آخر (يُنشأ إن لم يوجد)": ["Or type another folder (created if missing)", "O escribe otra carpeta (se crea si no existe)", "Ou saisissez un autre dossier (créé s'il n'existe pas)"],
  "حفظ هنا:": ["Save here:", "Guardar aquí:", "Enregistrer ici :"],
  "إن وُجد ملف بنفس الاسم لن يُستبدل، بل يُحفظ باسم جديد مثل «الاسم (1)».": ["If a file with the same name exists it will not be replaced; it is saved with a new name like «name (1)».", "Si existe un archivo con el mismo nombre no se reemplazará; se guarda con un nombre nuevo como «nombre (1)».", "Si un fichier du même nom existe, il ne sera pas remplacé ; il est enregistré sous un nouveau nom comme «nom (1)»."],
  "تنزيل إلى الجهاز": ["Download to device", "Descargar al dispositivo", "Télécharger sur l'appareil"],
  "بدأ التنزيل إلى جهازك": ["Download to your device started", "La descarga a tu dispositivo ha empezado", "Le téléchargement sur votre appareil a commencé"],
  "المشاركة غير متاحة هنا، فبدأ التنزيل بدلًا منها": ["Sharing is not available here, so download started instead", "Compartir no está disponible aquí, se inició la descarga", "Le partage n'est pas disponible ici, le téléchargement a commencé à la place"],
  "جارٍ التجميع…": ["Bundling…", "Agrupando…", "Regroupement…"],
  "تجميع الكل في ملف ZIP واحد": ["Bundle all into one ZIP file", "Agrupar todo en un archivo ZIP", "Regrouper tout dans un fichier ZIP"],
  "العودة إلى الملفات المنفصلة": ["Back to separate files", "Volver a archivos separados", "Revenir aux fichiers séparés"],
  "يلزم السماح بالوصول إلى ملفات الهاتف للحفظ هنا. فعّل الإذن ثم حاول مجددًا.": ["Phone file access is needed to save here. Enable the permission and try again.", "Se necesita acceso a los archivos del teléfono para guardar aquí. Activa el permiso e inténtalo de nuevo.", "L'accès aux fichiers du téléphone est nécessaire pour enregistrer ici. Activez l'autorisation et réessayez."],
  "هذا المجلد خارج تخزين الهاتف المشترك. اختر مجلدًا مثل Download أو Documents.": ["This folder is outside shared phone storage. Choose a folder like Download or Documents.", "Esta carpeta está fuera del almacenamiento compartido. Elige una carpeta como Download o Documents.", "Ce dossier est hors du stockage partagé. Choisissez un dossier comme Download ou Documents."],
  "هذا المسار ملف وليس مجلدًا. اختر مجلدًا آخر.": ["This path is a file, not a folder. Choose another folder.", "Esta ruta es un archivo, no una carpeta. Elige otra carpeta.", "Ce chemin est un fichier, pas un dossier. Choisissez un autre dossier."],
  "الملف كبير جدًا لهذا الحفظ. جرّب المشاركة أو «ملفاتي».": ["The file is too large for this save. Try sharing or «My files».", "El archivo es demasiado grande para este guardado. Prueba compartir o «Mis archivos».", "Le fichier est trop volumineux pour cet enregistrement. Essayez le partage ou «Mes fichiers»."],
  "تعذّر إتمام العملية. حاول مجددًا.": ["Could not complete the operation. Try again.", "No se pudo completar la operación. Inténtalo de nuevo.", "Impossible de terminer l'opération. Réessayez."],
  "يُحفظ المستند في «ملفاتي»، ويمكنك أيضًا حفظه على الهاتف في مكان تختاره أو مشاركته خارجيًا.": ["The document is saved in «My files», and you can also save it to the phone in a place you choose or share it externally.", "El documento se guarda en «Mis archivos» y también puedes guardarlo en el teléfono donde elijas o compartirlo externamente.", "Le document est enregistré dans «Mes fichiers», et vous pouvez aussi l'enregistrer sur le téléphone à l'endroit de votre choix ou le partager à l'extérieur."],
  "الهاتف": ["Phone", "Teléfono", "Téléphone"],
  "لا ملفات بعد.": ["No files yet.", "Aún no hay archivos.", "Aucun fichier pour le moment."],
  "نقل إلى": ["Move to", "Mover a", "Déplacer vers"],
  "نسخ إلى": ["Copy to", "Copiar a", "Copier vers"],
  "إذن الوصول إلى الملفات": ["File access permission", "Permiso de acceso a archivos", "Autorisation d'accès aux fichiers"],
  "السماح بالوصول": ["Allow access", "Permitir acceso", "Autoriser l'accès"],
  "السماح بالوصول إلى ملفاتك": ["Allow access to your files", "Permitir acceso a tus archivos", "Autoriser l'accès à vos fichiers"],
  "ليس الآن": ["Not now", "Ahora no", "Pas maintenant"],
  "تعذّرت قراءة ملفات الهاتف. تأكد من منح الإذن ثم حاول من جديد.": ["Could not read phone files. Make sure permission is granted and try again.", "No se pudieron leer los archivos del teléfono. Comprueba el permiso e inténtalo de nuevo.", "Impossible de lire les fichiers du téléphone. Vérifiez l'autorisation et réessayez."],
  "لم يُمنح الإذن. فعّل «السماح بالوصول إلى كل الملفات» لتظهر ملفاتك.": ["Permission not granted. Enable «Allow access to all files» to show your files.", "Permiso no concedido. Activa «Permitir acceso a todos los archivos» para ver tus archivos.", "Autorisation non accordée. Activez «Autoriser l'accès à tous les fichiers» pour afficher vos fichiers."],
  "تعذّر طلب الإذن على هذا الهاتف.": ["Could not request permission on this phone.", "No se pudo solicitar el permiso en este teléfono.", "Impossible de demander l'autorisation sur ce téléphone."],
  "اختر صورًا من الجهاز": ["Choose images from the device", "Elige imágenes del dispositivo", "Choisissez des images de l'appareil"],
  "اختيار مجلد من الجهاز": ["Choose a folder from the device", "Elegir una carpeta del dispositivo", "Choisir un dossier de l'appareil"],
  "حفظ/مشاركة": ["Save / Share", "Guardar / Compartir", "Enregistrer / Partager"],
  "تشغيل ببرنامج آخر": ["Play with another app", "Reproducir con otra app", "Lire avec une autre application"],
  "تشغيل هنا": ["Play here", "Reproducir aquí", "Lire ici"],
  "فيديو كبير، يُفضَّل تشغيله بمشغل الهاتف حتى لا يثقل التطبيق": [
    "Large video — better played with the phone's player so the app stays light",
    "Vídeo grande: mejor reproducirlo con el reproductor del teléfono para que la app no se ralentice",
    "Grande vidéo : mieux vaut la lire avec le lecteur du téléphone pour garder l'application légère",
  ],
  "عرض الصورة": ["Show image", "Mostrar imagen", "Afficher l'image"],
  "صورة كبيرة، اضغط لعرضها": ["Large image, tap to show it", "Imagen grande, toca para mostrarla", "Grande image, touchez pour l'afficher"],
  "ملف كبير على الهاتف، افتحه ببرنامج آخر حتى لا يثقل التطبيق.": [
    "Large file on the phone — open it with another app so this app stays light.",
    "Archivo grande en el teléfono: ábrelo con otra app para que esta no se ralentice.",
    "Gros fichier sur le téléphone : ouvrez-le avec une autre application pour garder celle-ci légère.",
  ],
  "تعذّر فتح الملف ببرنامج آخر على هذا الهاتف.": [
    "Could not open the file with another app on this phone.",
    "No se pudo abrir el archivo con otra app en este teléfono.",
    "Impossible d'ouvrir le fichier avec une autre application sur ce téléphone.",
  ],
  "تعذّرت مشاركة الملف من هذا الهاتف.": [
    "Could not share the file from this phone.",
    "No se pudo compartir el archivo desde este teléfono.",
    "Impossible de partager le fichier depuis ce téléphone.",
  ],
  // ------------------------------------------------------------ archives
  "تجميع الملفات وضغطها": ["Bundle and compress files", "Agrupar y comprimir archivos", "Regrouper et compresser"],
  "اجمع عدة ملفات من الجهاز أو «ملفاتي» واضغطها في ملف ZIP واحد.": ["Gather several files from the device or «My files» and compress them into one ZIP file.", "Reúne varios archivos del dispositivo o de «Mis archivos» y comprímelos en un solo ZIP.", "Rassemblez plusieurs fichiers de l'appareil ou de «Mes fichiers» et compressez-les en un seul ZIP."],
  "فك ضغط الملفات": ["Extract archives", "Descomprimir archivos", "Décompresser"],
  "اعرض محتويات ZIP واختر ما تستخرجه. RAR يُفتح بتطبيق آخر.": ["View ZIP contents and choose what to extract. RAR opens with another app.", "Muestra el contenido del ZIP y elige qué extraer. RAR se abre con otra app.", "Affichez le contenu du ZIP et choisissez quoi extraire. RAR s'ouvre avec une autre application."],
  "فك الضغط": ["Extract", "Descomprimir", "Décompresser"],
  "ضغط الملف": ["Compress file", "Comprimir archivo", "Compresser le fichier"],
  "ضغط المجلد": ["Compress folder", "Comprimir carpeta", "Compresser le dossier"],
  "ضغط": ["Compress", "Comprimir", "Compresser"],
  "لا ملفات للضغط": ["No files to compress", "No hay archivos para comprimir", "Aucun fichier à compresser"],
  "تعذّرت قراءة الملفات المحددة": ["Could not read the selected files", "No se pudieron leer los archivos seleccionados", "Impossible de lire les fichiers sélectionnés"],
  "اختر ملفات من الجهاز أو من «ملفاتي»، سمِّ الأرشيف، ثم اضغطها في ملف ZIP واحد واحفظه على الهاتف أو شاركه خارجيًا.": ["Choose files from the device or «My files», name the archive, then compress them into one ZIP and save it to the phone or share it externally.", "Elige archivos del dispositivo o de «Mis archivos», nombra el archivo comprimido, comprímelos en un ZIP y guárdalo en el teléfono o compártelo externamente.", "Choisissez des fichiers de l'appareil ou de «Mes fichiers», nommez l'archive, compressez-les en un ZIP puis enregistrez-le sur le téléphone ou partagez-le à l'extérieur."],
  "اختر ملفات للضغط": ["Choose files to compress", "Elige archivos para comprimir", "Choisissez des fichiers à compresser"],
  "يمكنك اختيار عدة ملفات مرة واحدة": ["You can choose several files at once", "Puedes elegir varios archivos a la vez", "Vous pouvez choisir plusieurs fichiers à la fois"],
  "إضافة من «ملفاتي»": ["Add from «My files»", "Añadir desde «Mis archivos»", "Ajouter depuis «Mes fichiers»"],
  "لا ملفات محفوظة في «ملفاتي» بعد.": ["No files saved in «My files» yet.", "Aún no hay archivos guardados en «Mis archivos».", "Aucun fichier enregistré dans «Mes fichiers» pour le moment."],
  "إضافة": ["Add", "Añadir", "Ajouter"],
  "إلى الأرشيف": ["to the archive", "al archivo comprimido", "à l'archive"],
  "الحجم قبل الضغط:": ["Size before compression:", "Tamaño antes de comprimir:", "Taille avant compression :"],
  "الملفات المختارة للضغط": ["Files chosen for compression", "Archivos elegidos para comprimir", "Fichiers choisis pour la compression"],
  "اسم ملف ZIP": ["ZIP file name", "Nombre del archivo ZIP", "Nom du fichier ZIP"],
  "ضغط عادي": ["Normal compression", "Compresión normal", "Compression normale"],
  "بدون ضغط (تجميع فقط)": ["No compression (bundle only)", "Sin compresión (solo agrupar)", "Sans compression (regroupement seul)"],
  "ضغط الملفات الآن": ["Compress files now", "Comprimir archivos ahora", "Compresser maintenant"],
  "مجموع الملفات كبير": ["The files total is large", "El total de archivos es grande", "Le total des fichiers est volumineux"],
  "الضغط داخل التطبيق يدعم حتى": ["In-app compression supports up to", "La compresión en la app admite hasta", "La compression dans l'application prend en charge jusqu'à"],
  "حتى لا يتجمد — قلّل الملفات أو قسّمها.": ["so it does not freeze — reduce or split the files.", "para que no se congele: reduce o divide los archivos.", "pour éviter tout blocage : réduisez ou divisez les fichiers."],
  "تعذّر إنشاء ملف ZIP. تأكد أن الملفات قابلة للقراءة وحاول مجددًا.": ["Could not create the ZIP file. Make sure the files are readable and try again.", "No se pudo crear el archivo ZIP. Comprueba que los archivos se pueden leer e inténtalo de nuevo.", "Impossible de créer le fichier ZIP. Vérifiez que les fichiers sont lisibles et réessayez."],
  "جاهز! الحجم قبل:": ["Ready! Size before:", "¡Listo! Tamaño antes:", "Prêt ! Taille avant :"],
  "بعد:": ["after:", "después:", "après :"],
  "وفّرت": ["saved", "ahorraste", "économisé"],
  "اختر ملف ZIP لعرض محتوياته، حدّد ما تريد استخراجه، ثم احفظه على الهاتف في مكان تختاره أو في «ملفاتي» أو شاركه خارجيًا.": ["Choose a ZIP file to view its contents, select what to extract, then save it to the phone where you choose, in «My files», or share it externally.", "Elige un archivo ZIP para ver su contenido, selecciona qué extraer y guárdalo en el teléfono donde elijas, en «Mis archivos» o compártelo externamente.", "Choisissez un fichier ZIP pour voir son contenu, sélectionnez quoi extraire, puis enregistrez-le sur le téléphone à l'endroit de votre choix, dans «Mes fichiers» ou partagez-le à l'extérieur."],
  "اختيار أرشيف آخر": ["Choose another archive", "Elegir otro archivo comprimido", "Choisir une autre archive"],
  "اختر ملف ZIP": ["Choose a ZIP file", "Elige un archivo ZIP", "Choisissez un fichier ZIP"],
  "ZIP مدعوم هنا — RAR يُفتح بتطبيق آخر": ["ZIP is supported here — RAR opens with another app", "ZIP es compatible aquí; RAR se abre con otra app", "ZIP est pris en charge ici — RAR s'ouvre avec une autre application"],
  "ملفات RAR غير مدعومة داخل التطبيق حاليًا.": ["RAR files are not supported inside the app yet.", "Los archivos RAR aún no son compatibles dentro de la app.", "Les fichiers RAR ne sont pas encore pris en charge dans l'application."],
  "فك RAR يحتاج مكتبة خاصة غير متوفرة هنا، فلا ندّعي دعمه. افتح الملف بتطبيق آخر على هاتفك، أو حوّله إلى ZIP ثم فكّه هنا.": ["Extracting RAR needs a special library that is not available here, so we do not claim to support it. Open the file with another app on your phone, or convert it to ZIP and extract it here.", "Descomprimir RAR necesita una biblioteca especial que no está disponible aquí, así que no afirmamos admitirlo. Abre el archivo con otra app en tu teléfono o conviértelo a ZIP y descomprímelo aquí.", "L'extraction RAR nécessite une bibliothèque spéciale indisponible ici, nous ne prétendons donc pas la prendre en charge. Ouvrez le fichier avec une autre application sur votre téléphone, ou convertissez-le en ZIP et extrayez-le ici."],
  "فتح بتطبيق آخر على الهاتف": ["Open with another app on the phone", "Abrir con otra app en el teléfono", "Ouvrir avec une autre application sur le téléphone"],
  "جارٍ قراءة الأرشيف…": ["Reading the archive…", "Leyendo el archivo comprimido…", "Lecture de l'archive…"],
  "الأرشيف كبير": ["The archive is large", "El archivo comprimido es grande", "L'archive est volumineuse"],
  "فك الضغط داخل التطبيق يدعم حتى": ["In-app extraction supports up to", "La descompresión en la app admite hasta", "L'extraction dans l'application prend en charge jusqu'à"],
  "حتى لا يتجمد — افتحه بتطبيق آخر على الهاتف.": ["so it does not freeze — open it with another app on the phone.", "para que no se congele: ábrelo con otra app en el teléfono.", "pour éviter tout blocage : ouvrez-la avec une autre application sur le téléphone."],
  "تعذّر قراءة هذا الأرشيف. تأكد أنه ملف ZIP صالح وغير محمي بكلمة مرور.": ["Could not read this archive. Make sure it is a valid ZIP file and not password-protected.", "No se pudo leer este archivo comprimido. Comprueba que es un ZIP válido y no está protegido con contraseña.", "Impossible de lire cette archive. Vérifiez qu'il s'agit d'un ZIP valide et non protégé par mot de passe."],
  "محتويات الأرشيف:": ["Archive contents:", "Contenido del archivo comprimido:", "Contenu de l'archive :"],
  "محتويات الأرشيف": ["Archive contents", "Contenido del archivo comprimido", "Contenu de l'archive"],
  "محمي بكلمة مرور": ["password-protected", "protegido con contraseña", "protégé par mot de passe"],
  "استخراج الملفات المحددة": ["Extract selected files", "Extraer los archivos seleccionados", "Extraire les fichiers sélectionnés"],
  "جارٍ الاستخراج…": ["Extracting…", "Extrayendo…", "Extraction…"],
  "استخراج المحدد": ["Extract selected", "Extraer seleccionados", "Extraire la sélection"],
  "حجم الملفات بعد الفك كبير": ["The extracted size is large", "El tamaño tras descomprimir es grande", "La taille après extraction est volumineuse"],
  "حدّد ملفات أقل أو افتح الأرشيف بتطبيق آخر.": ["Select fewer files or open the archive with another app.", "Selecciona menos archivos o abre el comprimido con otra app.", "Sélectionnez moins de fichiers ou ouvrez l'archive avec une autre application."],
  "هذا الأرشيف محمي بكلمة مرور، فلا يمكن فكه هنا.": ["This archive is password-protected, so it cannot be extracted here.", "Este archivo comprimido está protegido con contraseña, no se puede descomprimir aquí.", "Cette archive est protégée par mot de passe, elle ne peut pas être extraite ici."],
  "تعذّر استخراج الملفات المحددة من هذا الأرشيف.": ["Could not extract the selected files from this archive.", "No se pudieron extraer los archivos seleccionados de este comprimido.", "Impossible d'extraire les fichiers sélectionnés de cette archive."],
  "استُخرج": ["Extracted", "Se extrajeron", "Extraits :"],
  "ملف. اختر أين تحفظه:": ["files. Choose where to save them:", "archivos. Elige dónde guardarlos:", "fichiers. Choisissez où les enregistrer :"],
};

// Sorted longest-first so full sentences beat their fragments.
const KEYS = Object.keys(DICT).sort((a, b) => b.length - a.length);
const ARABIC = /[\u0600-\u06FF]/;
const ARABIC_LETTER = /[\u0621-\u064A\u066E-\u06D3\u064B-\u0652]/;

export function translateText(text: string, lang: Lang): string {
  if (lang === "ar" || !ARABIC.test(text)) return text;
  const idx = lang === "en" ? 0 : lang === "es" ? 1 : 2;
  let out = text;
  for (const key of KEYS) {
    let from = 0;
    for (;;) {
      const at = out.indexOf(key, from);
      if (at < 0) break;
      const before = at > 0 ? out[at - 1] : "";
      const after = out[at + key.length] ?? "";
      // Don't match inside a longer Arabic word (e.g. ملف inside الملفات).
      const first = key[0] ?? "";
      const last = key[key.length - 1] ?? "";
      if (
        (before && ARABIC_LETTER.test(before) && ARABIC_LETTER.test(first)) ||
        (after && ARABIC_LETTER.test(after) && ARABIC_LETTER.test(last))
      ) {
        from = at + key.length;
        continue;
      }
      const replacement = DICT[key]?.[idx] ?? key;
      out = out.slice(0, at) + replacement + out.slice(at + key.length);
      from = at + replacement.length;
    }
  }
  return out;
}

// ------------------------------------------------------------ DOM engine

const ATTRS = ["aria-label", "placeholder", "title", "alt"] as const;
// Text nodes inside these are user content; attributes (placeholder,
 // aria-label) on inputs are UI and still translate.
const SKIP_SELECTOR =
  "script, style, textarea, input, [contenteditable='true'], .doc-body, [data-no-i18n], [dir='auto']";
const SKIP_ATTRS_SELECTOR =
  "script, style, textarea, [contenteditable='true'], .doc-body, [data-no-i18n]";

let currentLang: Lang = "ar";
let observer: MutationObserver | null = null;
const textOriginals = new WeakMap<Text, string>();
const attrOriginals = new WeakMap<Element, Map<string, string>>();
const knownText = new WeakSet<Text>();
const knownEls = new WeakSet<Element>();

function isSkipped(node: Node): boolean {
  const el = node instanceof Element ? node : node.parentElement;
  return !!el?.closest(SKIP_SELECTOR);
}

function translateTextNode(node: Text) {
  if (isSkipped(node)) return;
  const value = node.nodeValue ?? "";
  if (!knownText.has(node)) {
    knownText.add(node);
    if (ARABIC.test(value)) textOriginals.set(node, value);
  }
  const original = textOriginals.get(node);
  if (original === undefined) {
    // React may reuse a node for new Arabic text after we saw it.
    if (ARABIC.test(value) && currentLang !== "ar") {
      textOriginals.set(node, value);
      const t = translateText(value, currentLang);
      if (t !== value) node.nodeValue = t;
    }
    return;
  }
  if (currentLang === "ar") {
    if (value !== original) node.nodeValue = original;
    return;
  }
  // If React changed the text since, the new Arabic becomes the original.
  const expected = translateText(original, currentLang);
  if (value !== expected && ARABIC.test(value)) {
    textOriginals.set(node, value);
    const t = translateText(value, currentLang);
    if (t !== value) node.nodeValue = t;
    return;
  }
  if (value !== expected) node.nodeValue = expected;
}

function translateElementAttrs(el: Element) {
  if (el.closest(SKIP_ATTRS_SELECTOR)) return;
  let store = attrOriginals.get(el);
  for (const attr of ATTRS) {
    const value = el.getAttribute(attr);
    if (value === null) continue;
    if (!knownEls.has(el) || !store?.has(attr)) {
      if (ARABIC.test(value)) {
        if (!store) {
          store = new Map();
          attrOriginals.set(el, store);
        }
        store.set(attr, value);
      }
    }
    const original = store?.get(attr);
    if (original === undefined) {
      if (ARABIC.test(value) && currentLang !== "ar") {
        if (!store) {
          store = new Map();
          attrOriginals.set(el, store);
        }
        store.set(attr, value);
        const t = translateText(value, currentLang);
        if (t !== value) el.setAttribute(attr, t);
      }
      continue;
    }
    if (currentLang === "ar") {
      if (value !== original) el.setAttribute(attr, original);
      continue;
    }
    const expected = translateText(original, currentLang);
    if (value !== expected && ARABIC.test(value)) {
      store?.set(attr, value);
      const t = translateText(value, currentLang);
      if (t !== value) el.setAttribute(attr, t);
    } else if (value !== expected) {
      el.setAttribute(attr, expected);
    }
  }
  knownEls.add(el);
}

function translateTree(root: Node) {
  if (root instanceof Text) {
    translateTextNode(root);
    return;
  }
  if (!(root instanceof Element) && root !== document.body) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let node: Node | null = walker.currentNode;
  while (node) {
    if (node instanceof Text) translateTextNode(node);
    else if (node instanceof Element) translateElementAttrs(node);
    node = walker.nextNode();
  }
}

const TITLES: Record<Lang, string> = {
  ar: "أدوات الملفات",
  en: "File Tools",
  es: "Herramientas de archivos",
  fr: "Outils de fichiers",
};

/** Apply a language to the whole app: direction, title and all UI text. */
export function applyLanguage(lang: Lang) {
  currentLang = lang;
  const root = document.documentElement;
  root.lang = lang;
  root.dir = lang === "ar" ? "rtl" : "ltr";
  document.title = TITLES[lang];
  if (!document.body) return;
  translateTree(document.body);
  if (lang === "ar") {
    observer?.disconnect();
    observer = null;
    return;
  }
  if (!observer) {
    observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "characterData" && m.target instanceof Text) {
          translateTextNode(m.target);
        } else if (m.type === "attributes" && m.target instanceof Element) {
          translateElementAttrs(m.target);
        } else if (m.type === "childList") {
          m.addedNodes.forEach((n) => translateTree(n));
        }
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRS],
    });
  }
}

export function currentLanguage(): Lang {
  return currentLang;
}
