# Kodbank

Simple demo banking app with:

- **Registration** with `uid`, `uname`, `password`, `email`, `phone`, and role (fixed to `customer`) and an initial balance of `100000`.
- **Login** with username and password, issuing a JWT token (subject = username, `role` claim) signed with a shared secret.
- **Balance check** that validates the JWT from an HTTP-only cookie and returns the current balance with a celebratory background animation.

## Stack

- **Backend**: Node.js, Express, SQLite, JWT, bcrypt, cookies
- **Frontend**: Vanilla HTML/CSS/JS served from the `public` folder

## Setup

1. Install dependencies:

   ```bash
   npm install express sqlite3 jsonwebtoken bcryptjs cookie-parser
   ```

2. Start the server:

   ```bash
   npm start
   ```

3. Open `http://localhost:3000` in your browser.

   - You will see the **registration** page.
   - On successful registration you will be redirected to the **login** page.
   - On successful login you will be redirected to the **dashboard**.
   - On the dashboard, click **Check balance** to validate the JWT and see:
     `Your balance is: <balance>` with a party-style background animation.

