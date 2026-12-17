import type { Locale } from "@signalecho/contracts";

export const messages = {
  "en-GB": [
    "Resource not found",
    "The request could not be completed"
  ],
  "en-US": [
    "Resource not found",
    "The request could not be completed"
  ],
  "es-ES": [
    "Recurso no encontrado",
    "No se pudo completar la solicitud"
  ],
  "ca-ES": [
    "No s’ha trobat el recurs",
    "No s’ha pogut completar la sol·licitud"
  ],
  "pt-PT": [
    "Recurso não encontrado",
    "Não foi possível concluir o pedido"
  ],
  "pt-BR": [
    "Recurso não encontrado",
    "Não foi possível concluir a solicitação"
  ],
  "it-IT": [
    "Risorsa non trovata",
    "Impossibile completare la richiesta"
  ],
  "ru-RU": [
    "Ресурс не найден",
    "Не удалось выполнить запрос"
  ],
  "de-DE": [
    "Ressource nicht gefunden",
    "Die Anfrage konnte nicht abgeschlossen werden"
  ],
  "fr-FR": [
    "Ressource introuvable",
    "La demande n’a pas pu être traitée"
  ],
  "uk-UA": [
    "Ресурс не знайдено",
    "Не вдалося виконати запит"
  ],
  "et-EE": [
    "Ressurssi ei leitud",
    "Taotlust ei õnnestunud täita"
  ],
  "pl-PL": [
    "Nie znaleziono zasobu",
    "Nie udało się zrealizować żądania"
  ],
  "bg-BG": [
    "Ресурсът не е намерен",
    "Заявката не можа да бъде изпълнена"
  ],
  "zh-Hans": [
    "未找到资源",
    "无法完成请求"
  ],
  "hi-IN": [
    "संसाधन नहीं मिला",
    "अनुरोध पूरा नहीं हो सका"
  ],
  "ja-JP": [
    "リソースが見つかりません",
    "リクエストを完了できませんでした"
  ],
  "he-IL": [
    "המשאב לא נמצא",
    "לא ניתן היה להשלים את הבקשה"
  ],
  "ur-PK": [
    "وسیلہ نہیں ملا",
    "درخواست مکمل نہیں ہو سکی"
  ],
  "af-ZA": [
    "Hulpbron nie gevind nie",
    "Die versoek kon nie voltooi word nie"
  ],
  "ar": [
    "لم يتم العثور على المورد",
    "تعذّر إكمال الطلب"
  ],
  "ko-KR": [
    "리소스를 찾을 수 없습니다",
    "요청을 완료할 수 없습니다"
  ],
  "tr-TR": [
    "Kaynak bulunamadı",
    "İstek tamamlanamadı"
  ],
  "id-ID": [
    "Sumber daya tidak ditemukan",
    "Permintaan tidak dapat diselesaikan"
  ],
  "vi-VN": [
    "Không tìm thấy tài nguyên",
    "Không thể hoàn thành yêu cầu"
  ]
} satisfies Record<Locale, readonly [notFound: string, internal: string]>;
