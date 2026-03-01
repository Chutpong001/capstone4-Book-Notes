import express from "express";
import axios from "axios";
import bodyParser from "body-parser";
import pg from 'pg';

const db = new pg.Client({
  user: "YourUser",
  host: "localhost",
  database: "NameOfYourDb",
  password: "YourPassword",
  post: YourPort
});

db.connect();
const app = express();
const port = 3000;

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));

let allBooks = [];

async function checkBooklist() {
  const result = await db.query("SELECT * FROM public.books ORDER BY date_read DESC");
  allBooks = result.rows;
  return allBooks;
}

app.get("/", async (req, res) => {
  try {
    const allBooks = await checkBooklist();

    res.render("index.ejs", {
      editId: null,
      title: null,
      subtitle: null,
      author: null,
      isbn: null,
      ol: null,
      rating: null,
      books: allBooks,
      review: null,
      date_read: null
    });

  } catch (err) {
    console.error(err);
    res.status(500).send("Database error");
  }

});

app.post("/search", async (req, res) => {
  const allBooks = await checkBooklist();
  try {
    const text = "ISBN:"
    const isbn = req.body.isbn;
    const combine = text + isbn;
    const result = await axios.get(`https://openlibrary.org/api/books?bibkeys=${text}${isbn}&format=json&jscmd=data`);
    // console.log(result.data[combine]);
    const books = result.data[combine];
    const authorUrl = books.authors[0].url;
    const parts = authorUrl.split("/");
    const authorOLID = parts[4];
    const authorName = parts[5];

    let bookDetail = [];

    bookDetail.push(books.title);
    bookDetail.push(books.subtitle);
    bookDetail.push(authorName);
    bookDetail.push(isbn);
    bookDetail.push(authorOLID);

    // console.log(books);
    // console.log(bookDetail);
    // console.log(parts);

    res.render("index.ejs", {
      title: bookDetail[0],
      subtitle: bookDetail[1],
      author: bookDetail[2],
      isbn: bookDetail[3],
      ol: bookDetail[4],
      books: allBooks,
      editId: null,
      review: null,
      rating: null,
      date_read: null
    });
  }
  catch (err) {
    res.send("Error fetching data: " + err.message);
  }
});


app.post("/add", async (req, res) => {
  // console.log(req.body);
  try {
    const {
      isbn,
      title,
      author,
      subtitle,
      review,
      rating,
      date_read
    } = req.body;

    const query = `INSERT INTO public.books(title, subtitle, author, isbn, rating, notes, date_read, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *;`;

    const values = [
      title,
      subtitle,
      author,
      isbn,
      rating,
      review,       // review → notes
      date_read,
      new Date()    // created_at
    ];

    const result = await db.query(query, values);

    // console.log("Inserted:", result.rows[0]);
    res.redirect("/"); // หรือ res.json({ success: true })
  } catch (err) {
    console.error(err);
    res.status(500).send("Database error: " + err.message);
  }
});


app.get("/edit/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const books = await checkBooklist();
    const result = await db.query("SELECT * FROM public.books WHERE id = $1", [id]);
    const book = result.rows[0];
    // console.log(book);
    res.render("index.ejs", {
      books: books, // ✅ ต้องส่งกลับไปเสมอ
      editId: book.id,
      isbn: book.isbn,
      title: book.title,
      subtitle: book.subtitle,
      author: book.author,
      review: book.notes,
      rating: book.rating,
      ol: null,
      date_read: book.date_read.toISOString().split("T")[0]
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Edit error");
  }
});



app.post("/update/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const {
      isbn,
      title,
      author,
      subtitle,
      review,
      rating,
      date_read
    } = req.body;

    await db.query(`UPDATE public.books SET isbn = $1,title = $2,author = $3,subtitle = $4,notes = $5,rating = $6,date_read = $7 WHERE id = $8`,[
        isbn,
        title,
        author,
        subtitle,
        review,
        rating,
        date_read,
        id
      ]
    );
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("Update error");
  }
});



app.post("/delete/:id", async (req, res) => {
  try {
    const id = req.params.id;

    await db.query(
      "DELETE FROM public.books WHERE id = $1",
      [id]
    );

    res.redirect("/");

  } catch (err) {
    console.error(err);
    res.status(500).send("Delete error");
  }
});




// start server
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});

