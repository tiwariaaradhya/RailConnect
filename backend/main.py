
import os
import jwt
import mysql.connector

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from pydantic import BaseModel, Field, EmailStr
from pwdlib import PasswordHash
from dotenv import load_dotenv

from database import get_connection


# ==========================================
# APPLICATION CONFIGURATION
# ==========================================

load_dotenv()

app = FastAPI(title="Railway Reservation System")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

password_hash = PasswordHash.recommended()

JWT_SECRET = os.getenv("JWT_SECRET")

if not JWT_SECRET:
    raise RuntimeError("JWT_SECRET is missing from .env")


# ==========================================
# PYDANTIC MODELS
# ==========================================

class CustomerRegister(BaseModel):
    customer_name: str = Field(min_length=2, max_length=50)
    phone: str = Field(min_length=10, max_length=15)
    email: EmailStr
    password: str = Field(min_length=8)


class CustomerLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)


class BookingRequest(BaseModel):
    customer_id: int
    train_id: int
    journey_date: date
    seats_booked: int = Field(gt=0)
    price_per_seat: Decimal = Field(gt=0)


# ==========================================
# HELPER FUNCTION
# ==========================================

def close_database(connection, cursor):
    if cursor:
        cursor.close()

    if connection and connection.is_connected():
        connection.close()


# ==========================================
# HOME ENDPOINT
# ==========================================

@app.get("/")
def home():
    return {
        "message": "Railway Reservation API is running"
    }


# ==========================================
# DATABASE TEST
# ==========================================

@app.get("/db-test")
def database_test():

    connection = None
    cursor = None

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("SELECT DATABASE()")
        result = cursor.fetchone()

        return {
            "message": "Database connected successfully",
            "database": result[0]
        }

    finally:
        close_database(connection, cursor)


# ==========================================
# CUSTOMER REGISTRATION
# ==========================================

@app.post("/register")
def register_customer(customer: CustomerRegister):

    connection = None
    cursor = None

    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        # Check existing email
        cursor.execute(
            "SELECT customer_id FROM Customer WHERE email = %s",
            (customer.email,)
        )

        if cursor.fetchone():
            raise HTTPException(
                status_code=409,
                detail="Email already registered"
            )

        # Generate secure password hash
        hashed_password = password_hash.hash(customer.password)

        # Insert customer
        cursor.execute("""
            INSERT INTO Customer
            (customer_name, phone, email, password_hash)
            VALUES (%s, %s, %s, %s)
        """, (
            customer.customer_name,
            customer.phone,
            customer.email,
            hashed_password
        ))

        new_customer_id = cursor.lastrowid

        connection.commit()

        return {
            "message": "Registration successful",
            "customer_id": new_customer_id,
            "customer_name": customer.customer_name,
            "email": customer.email
        }

    except HTTPException:
        if connection:
            connection.rollback()
        raise

    except mysql.connector.IntegrityError as e:
        if connection:
            connection.rollback()

        print("REGISTRATION DATABASE ERROR:", repr(e))

        raise HTTPException(
            status_code=409,
            detail="Email or customer information already exists"
        )

    except Exception as e:
        if connection:
            connection.rollback()

        print("REGISTRATION ERROR:", repr(e))

        raise HTTPException(
            status_code=500,
            detail="Registration failed. Check backend terminal."
        )

    finally:
        close_database(connection, cursor)


# ==========================================
# CUSTOMER LOGIN
# ==========================================

@app.post("/customer-login")
def customer_login(user: CustomerLogin):

    connection = None
    cursor = None

    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                customer_id,
                customer_name,
                email,
                password_hash
            FROM Customer
            WHERE email = %s
        """, (user.email,))

        customer = cursor.fetchone()

        if not customer or not customer["password_hash"]:
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password"
            )

        # Verify password
        if not password_hash.verify(
            user.password,
            customer["password_hash"]
        ):
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password"
            )

        # Generate JWT token
        token = jwt.encode(
            {
                "sub": str(customer["customer_id"]),
                "role": "customer",
                "exp": datetime.now(timezone.utc)
                + timedelta(hours=2)
            },
            JWT_SECRET,
            algorithm="HS256"
        )

        return {
            "message": "Login successful",
            "access_token": token,
            "token_type": "bearer",
            "customer": {
                "customer_id": customer["customer_id"],
                "customer_name": customer["customer_name"],
                "email": customer["email"]
            }
        }

    except HTTPException:
        raise

    except Exception as e:
        print("LOGIN ERROR:", repr(e))

        raise HTTPException(
            status_code=500,
            detail="Login failed"
        )

    finally:
        close_database(connection, cursor)


# ==========================================
# GET ALL TRAINS
# ==========================================

@app.get("/trains")
def get_trains():

    connection = None
    cursor = None

    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("SELECT * FROM Train")

        return cursor.fetchall()

    finally:
        close_database(connection, cursor)


# ==========================================
# SEARCH TRAINS
# ==========================================

@app.get("/search-trains")
def search_trains(
    source: str,
    destination: str,
    journey_date: date
):

    connection = None
    cursor = None

    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        query = """
            SELECT
                t.train_id,
                t.train_name,
                t.source,
                t.destination,
                t.total_seats,

                t.total_seats - COALESCE(
                    SUM(bd.seats_booked), 0
                ) AS available_seats

            FROM Train t

            LEFT JOIN Booking b
                ON t.train_id = b.train_id
                AND b.journey_date = %s
                AND b.status = 'Confirmed'

            LEFT JOIN Booking_Details bd
                ON b.booking_id = bd.booking_id

            WHERE LOWER(t.source) = LOWER(%s)
            AND LOWER(t.destination) = LOWER(%s)

            GROUP BY
                t.train_id,
                t.train_name,
                t.source,
                t.destination,
                t.total_seats
        """

        cursor.execute(
            query,
            (journey_date, source, destination)
        )

        return cursor.fetchall()

    finally:
        close_database(connection, cursor)


# ==========================================
# BOOK TICKET
# ==========================================

@app.post("/book-ticket")
def book_ticket(booking: BookingRequest):

    connection = None
    cursor = None

    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        connection.start_transaction()

        # Lock train row
        cursor.execute("""
            SELECT total_seats
            FROM Train
            WHERE train_id = %s
            FOR UPDATE
        """, (booking.train_id,))

        train = cursor.fetchone()

        if not train:
            raise HTTPException(
                status_code=404,
                detail="Train not found"
            )

        # Check customer
        cursor.execute("""
            SELECT customer_id
            FROM Customer
            WHERE customer_id = %s
        """, (booking.customer_id,))

        customer = cursor.fetchone()

        if not customer:
            raise HTTPException(
                status_code=404,
                detail="Customer not found"
            )

        # Calculate booked seats
        cursor.execute("""
            SELECT COALESCE(
                SUM(bd.seats_booked), 0
            ) AS booked_seats

            FROM Booking b

            JOIN Booking_Details bd
                ON b.booking_id = bd.booking_id

            WHERE b.train_id = %s
            AND b.journey_date = %s
            AND b.status = 'Confirmed'
        """, (
            booking.train_id,
            booking.journey_date
        ))

        booked = cursor.fetchone()["booked_seats"]

        available = train["total_seats"] - booked

        if booking.seats_booked > available:
            raise HTTPException(
                status_code=400,
                detail=f"Only {available} seats available"
            )

        # Insert booking
        cursor.execute("""
            INSERT INTO Booking
            (customer_id, train_id, booking_date, journey_date, status)
            VALUES (%s, %s, CURDATE(), %s, 'Confirmed')
        """, (
            booking.customer_id,
            booking.train_id,
            booking.journey_date
        ))

        booking_id = cursor.lastrowid

        # Insert booking details
        cursor.execute("""
            INSERT INTO Booking_Details
            (booking_id, seats_booked, price_per_seat)
            VALUES (%s, %s, %s)
        """, (
            booking_id,
            booking.seats_booked,
            booking.price_per_seat
        ))

        connection.commit()

        total_amount = (
            booking.seats_booked
            * booking.price_per_seat
        )

        return {
            "message": "Ticket booked successfully",
            "booking_id": booking_id,
            "seats_booked": booking.seats_booked,
            "total_amount": str(total_amount),
            "remaining_seats": available - booking.seats_booked,
            "status": "Confirmed"
        }

    except HTTPException:
        if connection:
            connection.rollback()
        raise

    except Exception as e:
        if connection:
            connection.rollback()

        print("BOOKING ERROR:", repr(e))

        raise HTTPException(
            status_code=500,
            detail="Booking failed. Check backend terminal."
        )

    finally:
        close_database(connection, cursor)


# ==========================================
# CUSTOMER BOOKING HISTORY
# ==========================================

@app.get("/my-bookings/{customer_id}")
def my_bookings(customer_id: int):

    connection = None
    cursor = None

    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        query = """
            SELECT
                b.booking_id,
                c.customer_name,
                t.train_name,
                t.source,
                t.destination,
                b.booking_date,
                b.journey_date,
                bd.seats_booked,
                bd.price_per_seat,
                (
                    bd.seats_booked * bd.price_per_seat
                ) AS total_amount,
                b.status

            FROM Booking b

            JOIN Customer c
                ON b.customer_id = c.customer_id

            JOIN Train t
                ON b.train_id = t.train_id

            JOIN Booking_Details bd
                ON b.booking_id = bd.booking_id

            WHERE b.customer_id = %s

            ORDER BY b.booking_date DESC
        """

        cursor.execute(query, (customer_id,))

        return cursor.fetchall()

    finally:
        close_database(connection, cursor)


# ==========================================
# CANCEL BOOKING
# ==========================================

@app.put("/cancel-booking/{booking_id}")
def cancel_booking(booking_id: int, customer_id: int):

    connection = None
    cursor = None

    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        connection.start_transaction()

        cursor.execute("""
            SELECT booking_id, status, journey_date
            FROM Booking
            WHERE booking_id = %s
            AND customer_id = %s
            FOR UPDATE
        """, (booking_id, customer_id))

        booking = cursor.fetchone()

        if not booking:
            raise HTTPException(
                status_code=404,
                detail="Booking not found"
            )

        if booking["status"] != "Confirmed":
            raise HTTPException(
                status_code=400,
                detail="Booking is already cancelled"
            )

        cursor.execute("""
            UPDATE Booking
            SET status = 'Cancelled'
            WHERE booking_id = %s
        """, (booking_id,))

        connection.commit()

        return {
            "message": "Ticket cancelled successfully",
            "booking_id": booking_id,
            "status": "Cancelled"
        }

    except HTTPException:
        if connection:
            connection.rollback()
        raise

    except Exception as e:
        if connection:
            connection.rollback()

        print("CANCELLATION ERROR:", repr(e))

        raise HTTPException(
            status_code=500,
            detail="Cancellation failed"
        )

    finally:
        close_database(connection, cursor)
