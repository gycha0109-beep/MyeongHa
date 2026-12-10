type ReaderSection = {
 id:string;
 title:string;
 paragraphs:readonly string[];
 summary?:string;
 keyPoint?:string;
 reflectionQuestion?:string;
 sourceState?:string;
 sourceText?:string;
};
export function NarrativeReaderArticle({sections,tocLabel='목차',intro,language}:{
 sections:readonly ReaderSection[];tocLabel?:string;intro?:string|undefined;language?:string|undefined;
}){
 return <article className="narrative-reader" lang={language}>
  {intro&&<p>{intro}</p>}
  <nav aria-label={tocLabel}><h2>{tocLabel}</h2>{sections.map((s,i)=><a key={s.id} href={'#narrative-section-'+i}>{s.title}</a>)}</nav>
  {sections.map((s,i)=><section key={s.id} id={'narrative-section-'+i}>
   <h2>{s.title}</h2>
   {s.sourceText&&<p data-source-state={s.sourceState}>{s.sourceText}</p>}
   {s.summary&&<p className="narrative-review-summary">{s.summary}</p>}
   {s.paragraphs.map((p,j)=><p key={j} lang={language}>{p}</p>)}
   {s.keyPoint&&<blockquote className="narrative-review-key"><strong>도윤의 한마디</strong><p>{s.keyPoint}</p></blockquote>}
   {s.reflectionQuestion&&<aside className="narrative-review-question"><strong>생각해 볼 질문</strong><p>{s.reflectionQuestion}</p></aside>}
  </section>)}
 </article>;
}
