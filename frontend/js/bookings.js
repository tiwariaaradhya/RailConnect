
const API_URL = "http://127.0.0.1:8000";

const bookingForm = document.getElementById("bookingForm");
const trainSelect = document.getElementById("trainSelect");
const journeyDate = document.getElementById("journeyDate");
const bookingMessage = document.getElementById("bookingMessage");

// Set today's date as minimum journey date
const today = new Date();
const localToday = new Date(
    today.getTime() - today.getTimezoneOffset() * 60000
).toISOString().split("T")[0];

journeyDate.min = localToday;

// Load trains
async function loadBookingTrains() {
    try {
        const response = await fetch(`${API_URL}/trains`);

        if (!response.ok) {
            throw new Error("Could not load trains.");
        }

        const data = await response.json();
        const trains = Array.isArray(data) ? data : data.trains || [];

        trainSelect.innerHTML = '<option value="">Select a train</option>';

        trains.forEach(train => {
            const option = document.createElement("option");

            option.value = train.train_id;
            option.textContent =
                `${train.train_name} (${train.source} → ${train.destination})`;

            trainSelect.appendChild(option);
        });

        // Select train passed from trains.html
        const params = new URLSearchParams(window.location.search);
        const selectedTrain = params.get("train_id");

        if (selectedTrain) {
            trainSelect.value = selectedTrain;
        }

    } catch (error) {
        trainSelect.innerHTML = '<option value="">Unable to load trains</option>';
        bookingMessage.textContent = error.message;
        bookingMessage.className = "auth-message error";
    }
}

// Submit booking
bookingForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const customerId = sessionStorage.getItem("customer_id");
    const trainId = Number(trainSelect.value);
    const date = journeyDate.value;
    const seats = Number(document.getElementById("seats").value);
    const button = bookingForm.querySelector("button");

    if (!customerId) {
        bookingMessage.textContent = "Please login before booking.";
        bookingMessage.className = "auth-message error";
        return;
    }

    if (!trainId || !date || !Number.isInteger(seats) || seats < 1 || seats > 6) {
        bookingMessage.textContent = "Please enter valid booking details.";
        bookingMessage.className = "auth-message error";
        return;
    }

    button.disabled = true;
    button.textContent = "Processing...";

    try {
        const response = await fetch(`${API_URL}/book-ticket`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                customer_id: Number(customerId),
                train_id: trainId,
                journey_date: date,
                seats_booked: seats
            })
        });

        const data = await response.json();

        if (!response.ok) {
            
        }

        bookingMessage.textContent =
            data.message || "Ticket booked successfully!";

        bookingMessage.className = "auth-message success";
        bookingForm.reset();

    } catch (error) {
        bookingMessage.textContent = error.message;
        bookingMessage.className = "auth-message error";

    } finally {
        button.disabled = false;
        button.textContent = "Confirm Booking";
    }
});

loadBookingTrains();

// MY BOOKINGS PAGE

const bookingsList = document.getElementById("bookingsList");
const myBookingsMessage = document.getElementById("myBookingsMessage");

async function loadMyBookings() {

    if (!bookingsList) return;

    const customerId = sessionStorage.getItem("customer_id");

    if (!customerId) {
        bookingsList.innerHTML = "";
        myBookingsMessage.textContent = "Please login to view your bookings.";
        myBookingsMessage.className = "auth-message error";
        return;
    }

    try {
        const response = await fetch(
            `${API_URL}/my-bookings/${encodeURIComponent(customerId)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Unable to load bookings.");
        }

        const bookings = Array.isArray(data)
            ? data
            : data.bookings || [];

        displayMyBookings(bookings);

    } catch (error) {
        bookingsList.innerHTML = "";
        myBookingsMessage.textContent = error.message;
        myBookingsMessage.className = "auth-message error";
    }
}

function displayMyBookings(bookings) {

    bookingsList.innerHTML = "";

    if (bookings.length === 0) {
        bookingsList.innerHTML = "<p>You have no bookings yet.</p>";
        return;
    }

    bookings.forEach(booking => {

        const card = document.createElement("div");
        card.className = "my-booking-card";

        const status = String(booking.status || "Unknown").toLowerCase();

        const details = document.createElement("div");
        details.className = "booking-details";

        const title = document.createElement("h2");
        title.textContent = booking.train_name || "Train";

        const info = document.createElement("p");
        info.textContent =
            `Booking ID: ${booking.booking_id} | Train ID: ${booking.train_id}`;

        const date = document.createElement("p");
        date.textContent = `Journey Date: ${booking.journey_date}`;

        const seats = document.createElement("p");
        seats.textContent = `Seats Booked: ${booking.seats_booked}`;

        const statusText = document.createElement("p");
        statusText.textContent = `Status: ${booking.status || "Unknown"}`;
        statusText.className = "booking-status";

        details.append(title, info, date, seats, statusText);
        card.appendChild(details);

        if (status === "confirmed" || status === "booked") {

            const cancelButton = document.createElement("button");
            cancelButton.textContent = "Cancel Booking";
            cancelButton.className = "cancel-booking-btn";

            cancelButton.addEventListener("click", () => {
                cancelBooking(booking.booking_id, cancelButton);
            });

            card.appendChild(cancelButton);
        }

        bookingsList.appendChild(card);
    });
}

// Cancel booking
async function cancelBooking(bookingId, button) {

    const customerId = sessionStorage.getItem("customer_id");

    if (!customerId) return;

    const confirmed = window.confirm(
        "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    button.disabled = true;
    button.textContent = "Cancelling...";

    try {
        const response = await fetch(
            `${API_URL}/cancel-booking/${encodeURIComponent(bookingId)}?customer_id=${encodeURIComponent(customerId)}`,
            {
                method: "PUT"
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Cancellation failed.");
        }

        myBookingsMessage.textContent =
            data.message || "Booking cancelled successfully.";

        myBookingsMessage.className = "auth-message success";

        await loadMyBookings();

    } catch (error) {
        myBookingsMessage.textContent = error.message;
        myBookingsMessage.className = "auth-message error";

        button.disabled = false;
        button.textContent = "Cancel Booking";
    }
}

// Load bookings only on My Bookings page
loadMyBookings();
