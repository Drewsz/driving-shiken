export function Explanation({ ja, en, source }: { ja: string; en: string; source: string }) {
  return (
    <section className="explanation" aria-label="解説 Explanation">
      <h3 className="section-label">
        解説 <span className="en-sub">Explanation</span>
      </h3>
      <p className="explanation-ja" lang="ja">
        {ja}
      </p>
      <p className="explanation-en" lang="en">
        {en}
      </p>
      <p className="explanation-source">
        <span className="source-label">出典</span> {source}
      </p>
    </section>
  );
}
