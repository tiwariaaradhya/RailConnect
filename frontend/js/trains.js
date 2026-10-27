
const API_URL = "http://127.0.0.1:8000";

const trainList = document.getElementById("trainList");
const trainSearch = document.getElementById("trainSearch");
const trainMessage = document.getElementById("trainMessage");
const refreshButton = document.getElementById("refreshTrains");

let allTrains = [];

// Fetch all trains from backend
async function loadTrains() {
    trainList.innerHTML = "<p>Loading trains...</p>";
    trainMessage.textContent = "";

    try {
        const response = await fetch(`${API_URL}/trains`);

        if (!response.ok) {
            throw new Error("Unable to load trains.");
        }

        const data = await response.json();

        allTrains = Array.isArray(data)
            ? data
            : data.trains || [];

        displayTrains(allTrains);

    } catch (error) {
        trainList.innerHTML = "";
        trainMessage.textContent = error.message;
        trainMessage.className = "auth-message error";
    }
}

// Display train cards
function displayTrains(trains) {
    trainList.innerHTML = "";

    if (trains.length === 0) {
        trainList.innerHTML = "<p>No trains found.</p>";
        return;
    }

    trains.forEach(train => {
        const card = document.createElement("div");
        card.className = "train-card";

        const trainName = train.train_name || "Unknown Train";
        const source = train.source || "N/A";
        const destination = train.destination || "N/A";
        const totalSeats = train.total_seats ?? "N/A";
        const trainId = train.train_id;

        card.innerHTML = `
            <div class="train-card-top">
                <span class="train-number">TRAIN #${trainId}</span>
                <span class="train-status">Available</span>
            </div>

            <h2>${trainName}</h2>

            <div class="train-route">
                <div>
                    <small>FROM</small>
                    <h3>${source}</h3>
                </div>

                <span class="route-arrow">→</span>

                <div>
                    <small>TO</small>
                    <h3>${destination}</h3>
                </div>
            </div>

            <div class="train-card-bottom">
                <p>Total Seats: <strong>${totalSeats}</strong></p>

                <button class="btn book-train-btn">
                    Book Now
                </button>
            </div>
        `;

        card.querySelector(".book-train-btn").addEventListener("click", () => {
            window.location.href =
                `booking.html?train_id=${encodeURIComponent(trainId)}`;
        });

        trainList.appendChild(card);
    });
}

// Search trains on frontend
trainSearch.addEventListener("input", function () {
    const searchValue = trainSearch.value.toLowerCase().trim();

    const filteredTrains = allTrains.filter(train =>
        String(train.train_name || "").toLowerCase().includes(searchValue) ||
        String(train.source || "").toLowerCase().includes(searchValue) ||
        String(train.destination || "").toLowerCase().includes(searchValue)
    );

    displayTrains(filteredTrains);
});

// Refresh button
refreshButton.addEventListener("click", loadTrains);

// Initial load
loadTrains();
