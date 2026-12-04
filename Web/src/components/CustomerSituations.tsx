import "./CustomerSituations.css";
const situations = [
  {
    quote: "I love this antique table and chairs, but how would I get it home?",
    category: "ANTIQUE SHOPPING",
  },
  {
    quote: "I'd buy that riding mower if I could only get it home.",
    category: "YARD SALE FINDS",
  },
  {
    quote: "How are we going to get this old couch to the landfill?",
    category: "HOME CLEANOUTS",
  },
];

export default function CustomerSituations() {
  return (
    <section className="customer-situations">
      <div className="situations-heading">
        <h2>Ever find something you wanted, but couldn't get it home?</h2>
        <p>We've all been there.</p>
      </div>

      <div className="situations-grid">
        {situations.map((item) => (
          <article className="situation-card" key={item.category}>
            <blockquote>“{item.quote}”</blockquote>
            <span className="situation-category">
              {item.category}
            </span>
          </article>
        ))}
      </div>

      <div className="situations-footer">
        <h3>That's where Laster comes in.</h3>
        <p>
          Find a local driver to pick it up and get it
          where it needs to go.
        </p>
      </div>
    </section>
  );
}
