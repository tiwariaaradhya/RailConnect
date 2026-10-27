
const API_URL = "http://127.0.0.1:8000";

// Customer Registration
const registerForm = document.getElementById("registerForm");

if (registerForm) {

    registerForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const customerName =
            document.getElementById("customerName").value.trim();

        const phone =
            document.getElementById("phone").value.trim();

        const email =
            document.getElementById("email").value.trim();

        const password =
            document.getElementById("password").value;

        const confirmPassword =
            document.getElementById("confirmPassword").value;

        const message =
            document.getElementById("registerMessage");

        message.textContent = "";
        message.className = "auth-message";

        if (password !== confirmPassword) {
            message.textContent = "Passwords do not match.";
            message.classList.add("error");
            return;
        }

        if (password.length < 8) {
            message.textContent =
                "Password must contain at least 8 characters.";
            message.classList.add("error");
            return;
        }

        const button = registerForm.querySelector("button[type='submit']");
        button.disabled = true;
        button.textContent = "Creating Account...";

        try {

            const response = await fetch(`${API_URL}/register`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    customer_name: customerName,
                    phone: phone,
                    email: email,
                    password: password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    typeof data.detail === "string"
                        ? data.detail
                        : "Registration failed. Please check your details."
                );
            }

            message.textContent =
                `Account created successfully! Customer ID: ${data.customer_id}`;

            message.classList.add("success");

            registerForm.reset();

        } catch (error) {

            console.error("Registration error:", error);

            message.textContent = error.message;
            message.classList.add("error");

        } finally {

            button.disabled = false;
            button.textContent = "Create Account";

        }

    });

}

// LOGIN FORM
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value;
        const message = document.getElementById("loginMessage");
        const button = loginForm.querySelector("button");

        message.textContent = "";

        button.disabled = true;
        button.textContent = "Logging in...";

        try {
            const response = await fetch(`${API_URL}/customer-login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email: email,
                    password: password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || "Login failed");
            }

            if (!data.access_token) {
                throw new Error("Login response does not contain an access token.");
            }

            sessionStorage.setItem("access_token", data.access_token);
            sessionStorage.setItem("customer_id", data.customer_id);
            sessionStorage.setItem("customer_name", data.customer_name);

            message.textContent = "Login successful! Redirecting...";
            message.className = "auth-message success";

            setTimeout(() => {
                window.location.href = "index.html";
            }, 1000);

        } catch (error) {
            message.textContent = error.message;
            message.className = "auth-message error";

        } finally {
            button.disabled = false;
            button.textContent = "Login";
        }
    });
}

