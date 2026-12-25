import {SAJU_EDITORIAL_COPY_V1} from '../../../web/ui-i18n-saju-editorial-copy-v1.js';
import {translateMobileUiCopy,type MobileUiLocale} from './mobile-ui-copy.js';
const copy:Record<string,readonly [string,string,string,string]>={
 '구매 내역':['Purchase history','購入履歴','购买记录','購買紀錄'],
 '내 이용권':['My passes','マイ利用券','我的使用券','我的使用券'],
 '내역을 확인하는 중입니다…':['Loading history…','履歴を確認しています…','正在查询记录…','正在查詢紀錄…'],
 '조회하지 못했습니다.':['Unable to load history.','履歴を取得できませんでした。','无法查询记录。','無法查詢紀錄。'],
 '확인된 결제 내역이 없습니다.':['No confirmed purchases.','確認済みの購入履歴はありません。','没有已确认的交易记录。','沒有已確認的交易紀錄。'],
 '확인된 이용권이 없습니다.':['No passes found.','確認済みの利用券はありません。','没有已确认的使用券。','沒有已確認的使用券。'],
 '결제 확인':['Payment confirmed','決済確認済み','支付已确认','付款已確認'],
 '결제 취소 또는 권한 회수':['Cancelled or revoked','決済取消・権限取消','支付取消或权限撤销','付款取消或權限撤銷'],
 '금액 미확인':['Amount unavailable','金額未確認','金额未确认','金額未確認'],
 '이용 가능':['Available','利用可能','可使用','可使用'],
 '이용 종료':['No longer available','利用終了','已结束','已結束'],
 '대화 이용권':['Chat pass','会話利用券','对话使用券','對話使用券'],
 '대화 사용':['Chat usage','会話の利用','对话使用','對話使用'],
 '발급':['Issued','発行','签发','簽發'],
 '잔여':['Remaining','残り','剩余','剩餘'],
 '최근 100건을 표시합니다.':['Showing the latest 100 entries.','最新100件を表示します。','显示最近100条记录。','顯示最近100筆紀錄。'],
 '출생 정보 수정':['Edit birth details','出生情報の編集','修改出生信息','修改出生資訊'],

 '해설 목차':['Contents','鑑定目次','解读目录','解讀目錄'],
 '출생 정보 확인':['Birth details','出生情報を確認','查看出生信息','查看出生資訊'],
 '사주를 펼치고 있습니다…':['Preparing your Saju…','四柱を開いています…','正在展开您的四柱…','正在展開您的四柱…'],
 '발급 완료일부터 1년간 온라인 열람 및 보관용 PDF 다운로드':['Read online and download your PDF for one year after issue','発行から1年間オンライン閲覧・保存用PDFダウンロード','签发后一年内可在线阅读和下载PDF','簽發後一年內可線上閱讀及下載PDF'],
 '나의 해설서를 다시 열어보세요.':['Revisit your personal readings.','あなただけの鑑定書を読み返しましょう。','再次阅读您的专属解读。','再次閱讀您的專屬解讀。'],
 '해설서를 확인할 수 없습니다.':['Your readings could not be loaded.','鑑定書を確認できません。','无法获取解读报告。','無法取得解讀報告。'],
 '아직 발급된 해설서가 없습니다.':['No readings have been issued yet.','まだ発行された鑑定書はありません。','尚未签发解读报告。','尚未簽發解讀報告。'],
 '발급 상태 확인':['Check status','発行状況を確認','查看签发状态','查看簽發狀態'],
 '발급 대기 중':['Waiting to be issued','発行待ち','等待签发','等待簽發'],
 '해설 생성 중':['Preparing your reading','鑑定書を作成中','正在生成解读','正在生成解讀'],
 '발급 보류':['Issuance on hold','発行保留','签发暂缓','簽發暫緩'],
 '로그인 후 다시 열어 주세요.':['Sign in to open your readings.','ログインして鑑定書を開いてください。','登录后查看您的解读报告。','登入後查看您的解讀報告。'],
 'PDF를 다운로드하지 못했습니다.':['PDF download failed.','PDFをダウンロードできませんでした。','PDF下载失败。','PDF下載失敗。'],
 'PDF 다운로드':['Download PDF','PDFをダウンロード','下载PDF','下載PDF'],
};
export function syncedMobileCopy(source:string,locale:MobileUiLocale){
 if(locale==='ko-KR')return source;
 return SAJU_EDITORIAL_COPY_V1.get(source)?.[locale]??copy[source]?.[locale==='en-US'?0:locale==='ja-JP'?1:locale==='zh-CN'?2:3]??translateMobileUiCopy(source,locale);
}
