var DAY_START = 8;
var DAY_END_WEEK = 22;
var DAY_END_FRI = 17;
var MAX_MINUTES = 180;
var MIN_MINUTES = 30;
var PX_PER_MIN = 1.2;

var TIME_STEP = 15; // for 15 min increments

var DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri"];

var currentStation = null;
var weekOffset = 0;
var selectedDay = null;
var isDragging = false;
var dragStartMin = null;
var dragEndMin = null;

var bookings = {};
var activeEditKey = null;
var activeEditIndex = null;

function openModal(stationNumber) {
  currentStation = stationNumber;
  weekOffset = 0;
  selectedDay = null;
  isDragging = false;
  dragStartMin = null;
  dragEndMin = null;

  document.getElementById("modalTitle").textContent =
    "Station " + stationNumber;
  resetForm();
  renderCalendar();

  document.getElementById("modalOverlay").classList.add("active");
  document.body.style.overflow = "hidden";

  setTimeout(function () {
    var now = new Date();
    var nowMin = now.getHours() * 60 + now.getMinutes();
    var scrollTo = Math.max(0, (nowMin - DAY_START * 60 - 60) * PX_PER_MIN);
    var calWrap = document.getElementById("calWrap");
    if (calWrap) calWrap.scrollTop = scrollTo;
    updateNowLine();
  }, 0);
}

function closeModal() {
  document.getElementById("modalOverlay").classList.remove("active");
  document.body.style.overflow = "";
}

function handleOverlayClick(event) {
  if (event.target === document.getElementById("modalOverlay")) closeModal();
}

// Time helpers

function minutesToLabel(totalMin) {
  var hours24 = Math.floor(totalMin / 60);
  var minutes = totalMin % 60;
  var period = hours24 >= 12 ? "PM" : "AM";
  var hours12 = hours24 % 12;
  if (hours12 === 0) hours12 = 12;
  return (
    hours12 + ":" + (minutes < 10 ? "0" + minutes : "" + minutes) + " " + period
  );
}

function inputsToMinutes(h, m, period) {
  var hours24 = parseInt(h);
  if (period === "AM" && hours24 === 12) hours24 = 0;
  if (period === "PM" && hours24 !== 12) hours24 += 12;
  return hours24 * 60 + parseInt(m);
}

function minutesToInputs(totalMin) {
  var hours24 = Math.floor(totalMin / 60);
  var minutes = totalMin % 60;
  var period = hours24 >= 12 ? "PM" : "AM";
  var hours12 = hours24 % 12;
  if (hours12 === 0) hours12 = 12;
  return { h: hours12, m: minutes, period: period };
}

function getClosingMin(dayIndex) {
  return (dayIndex === 4 ? DAY_END_FRI : DAY_END_WEEK) * 60;
}

// Week / date helpers

function getWeekDates() {
  var today = new Date();
  var dayOfWeek = today.getDay();
  var daysFromMon = dayOfWeek - 1;
  if (dayOfWeek === 0) daysFromMon = -6;

  var monday = new Date(today);
  monday.setDate(today.getDate() - daysFromMon + weekOffset * 7);

  var dates = [];
  for (var i = 0; i < 5; i++) {
    var d = new Date(monday);
    d.setDate(monday.getDate() + i);
    dates.push(d);
  }
  return dates;
}

function makeBookingKey(date) {
  return (
    currentStation +
    "-" +
    date.getFullYear() +
    "-" +
    date.getMonth() +
    "-" +
    date.getDate()
  );
}

function isToday(date) {
  var today = new Date();
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
}

function isPast(date) {
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d < today;
}

function getMinuteFromY(clientY, bodyEl, dayIndex) {
  var rect = bodyEl.getBoundingClientRect();
  var fullH = (DAY_END_WEEK - DAY_START) * 60 * PX_PER_MIN;
  var relY = Math.max(0, Math.min(clientY - rect.top, fullH));
  var rawMin = relY / PX_PER_MIN + DAY_START * 60;
  // snap to time step
  rawMin = Math.round(rawMin / TIME_STEP) * TIME_STEP;
  return Math.max(DAY_START * 60, Math.min(rawMin, getClosingMin(dayIndex)));
}

function renderStickyHeaders(dates) {
  var container = document.getElementById("calHeaderDays");
  container.innerHTML = "";

  for (var di = 0; di < 5; di++) {
    var date = dates[di];
    var btn = document.createElement("div");
    btn.className = "cal-header-day";
    if (isToday(date)) btn.classList.add("today");
    if (selectedDay === di) btn.classList.add("selected-day");
    if (isPast(date)) btn.classList.add("past");

    btn.innerHTML =
      '<span class="cal-dow">' +
      DAY_NAMES[di] +
      "</span>" +
      '<span class="cal-date">' +
      date.getDate() +
      "</span>";

    // Only attach click for today or future days
    if (!isPast(date)) {
      (function (dayIdx, d) {
        btn.addEventListener("click", function () {
          selectDay(dayIdx, d, dates);
        });
      })(di, date);
    }

    container.appendChild(btn);
  }
}

function renderDayPicker(dates) {
  var picker = document.getElementById("dayPicker");
  picker.innerHTML = "";

  for (var di = 0; di < 5; di++) {
    var date = dates[di];
    var btn = document.createElement("button");
    btn.className = "day-btn";
    if (isToday(date)) btn.classList.add("today-btn");
    if (selectedDay === di) btn.classList.add("active");
    if (isPast(date)) {
      btn.classList.add("past");
      btn.disabled = true;
    }

    btn.innerHTML =
      '<span class="day-btn-name">' +
      DAY_NAMES[di] +
      "</span>" +
      '<span class="day-btn-date">' +
      date.getDate() +
      "</span>";

    if (!isPast(date)) {
      (function (dayIdx, d) {
        btn.addEventListener("click", function () {
          selectDay(dayIdx, d, dates);
        });
      })(di, date);
    }

    picker.appendChild(btn);
  }
}

// Called when user clicks a day button OR the sticky header
function selectDay(dayIdx, date, dates) {
  selectedDay = dayIdx;
  dragStartMin = null;
  dragEndMin = null;

  document.getElementById("bookingDay").textContent = date.toLocaleDateString(
    "en-US",
    { weekday: "long", month: "long", day: "numeric" },
  );

  updateSummary(null, null); // reset summary text
  renderCalendar(); // re-render to show selection highlight + clear draft
}

// Main calendar renderer

function renderCalendar() {
  var dates = getWeekDates();
  var gutter = document.getElementById("calGutter");
  var grid = document.getElementById("calGrid");
  var label = document.getElementById("calNavLabel");

  var opts = { month: "short", day: "numeric" };
  label.textContent =
    dates[0].toLocaleDateString("en-US", opts) +
    " – " +
    dates[4].toLocaleDateString("en-US", opts);

  renderStickyHeaders(dates);

  renderDayPicker(dates);

  gutter.innerHTML = "";
  gutter.style.height = (DAY_END_WEEK - DAY_START) * 60 * PX_PER_MIN + "px";

  for (var h = DAY_START; h <= DAY_END_WEEK; h++) {
    var lbl = document.createElement("div");
    lbl.className = "gutter-label";
    lbl.style.top = (h - DAY_START) * 60 * PX_PER_MIN + "px";
    lbl.textContent = minutesToLabel(h * 60)
      .replace(":00", "")
      .replace(" ", "");
    gutter.appendChild(lbl);
  }

  grid.innerHTML = "";

  for (var di = 0; di < 5; di++) {
    var date = dates[di];
    var col = document.createElement("div");
    col.className = "cal-col";

    var body = document.createElement("div");
    body.className = "cal-col-body";
    body.style.height = (DAY_END_WEEK - DAY_START) * 60 * PX_PER_MIN + "px";

    var dayClose = di === 4 ? DAY_END_FRI : DAY_END_WEEK;

    for (var hr = DAY_START; hr <= dayClose; hr++) {
      var hourLine = document.createElement("div");
      hourLine.className = "hour-line";
      hourLine.style.top = (hr - DAY_START) * 60 * PX_PER_MIN + "px";
      body.appendChild(hourLine);

      if (hr < dayClose) {
        [15, 30, 45].forEach(function (min) {
          var halfLine = document.createElement("div");
          halfLine.className = "half-line";
          halfLine.style.top =
            (hr - DAY_START) * 60 * PX_PER_MIN + min * PX_PER_MIN + "px";
          body.appendChild(halfLine);
        });
      }
    }

    if (di === 4) {
      var closedDiv = document.createElement("div");
      closedDiv.className = "closed-overlay";
      closedDiv.style.top = (DAY_END_FRI - DAY_START) * 60 * PX_PER_MIN + "px";
      closedDiv.style.height =
        (DAY_END_WEEK - DAY_END_FRI) * 60 * PX_PER_MIN + "px";
      body.appendChild(closedDiv);
    }

    // Existing bookings
    var key = makeBookingKey(date);
    if (bookings[key]) {
      bookings[key].forEach(function (bk, index) {
        body.appendChild(makeBlock(bk.startMin, bk.endMin, false, date, key, index));
      });
    }

    // Draft selection
    if (selectedDay === di && dragStartMin !== null && dragEndMin !== null) {
      var s = Math.min(dragStartMin, dragEndMin);
      var e = Math.max(dragStartMin, dragEndMin);
      body.appendChild(makeBlock(s, e, true));
    }

    attachDragEvents(body, di, dates);
    col.appendChild(body);
    grid.appendChild(col);
  }
}

// Block builder

function makeBlock(startMin, endMin, isDraft, date, bookingKey, bookingIndex) {
  var topPx = (startMin - DAY_START * 60) * PX_PER_MIN;
  var heightPx = Math.max((endMin - startMin) * PX_PER_MIN, 4);

  var block = document.createElement("div");
  block.style.top = topPx + "px";
  block.style.height = heightPx + "px";

  if (isDraft) {
    block.className = "booking-block draft";
  } else if (date && isToday(date)) {
    var now = new Date();
    var nowMin = now.getHours() * 60 + now.getMinutes();
    block.className =
      nowMin >= startMin ? "booking-block occupied" : "booking-block upcoming";
  } else {
    block.className = "booking-block upcoming";
  }

  if (!isDraft) {
    block.innerHTML =
      "<span>" +
      minutesToLabel(startMin) +
      "</span>" +
      "<span>" +
      minutesToLabel(endMin) +
      "</span>";

    block.addEventListener("click", function (e) {
      e.stopPropagation();
      openReservationEditor(bookingKey, bookingIndex);
    });
  }

  return block;
}

// Drag events

function attachDragEvents(body, dayIndex, dates) {
  body.addEventListener("mousedown", function (e) {
    e.preventDefault();

    var clickedMin = getMinuteFromY(e.clientY, body, dayIndex);
    if (clickedMin >= getClosingMin(dayIndex)) return;
    if (isPast(dates[dayIndex])) return;

    if (e.target.closest(".booking-block") && !e.target.closest(".booking-block.draft")) {
      return;
    }
    // Selecting via drag also sets the active day
    if (selectedDay !== dayIndex) {
      selectedDay = dayIndex;
      document.getElementById("bookingDay").textContent = dates[
        dayIndex
      ].toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      });
    }

    isDragging = true;
    dragStartMin = clickedMin;
    dragEndMin = clickedMin;

    // Remove any existing draft blocks
    document.querySelectorAll(".booking-block.draft").forEach(function (d) {
      d.parentNode.removeChild(d);
    });

    var draftBlock = makeBlock(clickedMin, clickedMin, true);
    body.appendChild(draftBlock);

    function updateDraft(currentMin) {
      var s = Math.min(dragStartMin, currentMin);
      var en = Math.max(dragStartMin, currentMin);
      draftBlock.style.top = (s - DAY_START * 60) * PX_PER_MIN + "px";
      draftBlock.style.height = Math.max((en - s) * PX_PER_MIN, 4) + "px";
    }

    function onMouseMove(e) {
      if (!isDragging) return;
      var currentMin = getMinuteFromY(e.clientY, body, dayIndex);
      dragEndMin =
        currentMin > dragStartMin
          ? Math.min(currentMin, dragStartMin + MAX_MINUTES)
          : Math.max(currentMin, dragStartMin - MAX_MINUTES);
      updateDraft(dragEndMin);
      fillFormFromDrag(dates);
    }

    function onMouseUp(e) {
      isDragging = false;
      var finalMin = getMinuteFromY(e.clientY, body, dayIndex);
      dragEndMin =
        finalMin > dragStartMin
          ? Math.min(finalMin, dragStartMin + MAX_MINUTES)
          : Math.max(finalMin, dragStartMin - MAX_MINUTES);

      var s = Math.min(dragStartMin, dragEndMin);
      var en = Math.max(dragStartMin, dragEndMin);
      dragStartMin = s;
      dragEndMin = en;

      fillFormFromDrag(dates);

      renderStickyHeaders(dates);
      renderDayPicker(dates);

      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    }

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  });
}

function fillFormFromDrag(dates) {
  if (dragStartMin === null || dragEndMin === null) return;
  var s = Math.min(dragStartMin, dragEndMin);
  var e = Math.max(dragStartMin, dragEndMin);

  var si = minutesToInputs(s);
  var ei = minutesToInputs(e);

  document.getElementById("startHour").value = si.h;
  document.getElementById("startMin").value = si.m < 10 ? "0" + si.m : si.m;
  document.getElementById("startPeriod").value = si.period;
  document.getElementById("endHour").value = ei.h;
  document.getElementById("endMin").value = ei.m < 10 ? "0" + ei.m : ei.m;
  document.getElementById("endPeriod").value = ei.period;

  document.getElementById("bookingDay").textContent = dates[
    selectedDay
  ].toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  updateSummary(s, e);
}

document
  .getElementById("startHour")
  .addEventListener("change", syncInputsToCalendar);
document
  .getElementById("startMin")
  .addEventListener("change", syncInputsToCalendar);
document
  .getElementById("startPeriod")
  .addEventListener("change", syncInputsToCalendar);
document
  .getElementById("endHour")
  .addEventListener("change", syncInputsToCalendar);
document
  .getElementById("endMin")
  .addEventListener("change", syncInputsToCalendar);
document
  .getElementById("endPeriod")
  .addEventListener("change", syncInputsToCalendar);

function syncInputsToCalendar() {
  if (selectedDay === null) {
    document.getElementById("bookingSummary").textContent =
      "Please select a day first using the day buttons above.";
    return;
  }
  var sh = document.getElementById("startHour").value;
  var sm = document.getElementById("startMin").value;
  var sp = document.getElementById("startPeriod").value;
  var eh = document.getElementById("endHour").value;
  var em = document.getElementById("endMin").value;
  var ep = document.getElementById("endPeriod").value;
  if (!sh || sm === "" || !eh || em === "") return;

  var startMin =
    Math.round(inputsToMinutes(sh, sm, sp) / TIME_STEP) * TIME_STEP;
  var endMin = Math.round(inputsToMinutes(eh, em, ep) / TIME_STEP) * TIME_STEP;
  // snap manual inputs
  dragStartMin = startMin;
  dragEndMin = endMin;
  renderCalendar();
  updateSummary(startMin, endMin);
}

function updateSummary(startMin, endMin) {
  var summaryEl = document.getElementById("bookingSummary");
  var bookBtn = document.getElementById("bookBtn");

  if (startMin === null || endMin === null) {
    summaryEl.textContent =
      "Select a day, then drag a time slot on the calendar — or enter times manually.";
    bookBtn.disabled = true;
    return;
  }

  var duration = endMin - startMin;

  if (duration <= 0) {
    summaryEl.textContent = "End time must be after start time.";
    bookBtn.disabled = true;
    return;
  }
  if (duration < MIN_MINUTES) {
    summaryEl.textContent =
      "Minimum booking is 30 minutes. Please lengthen your selection.";
    bookBtn.disabled = true;
    return;
  }
  if (duration > MAX_MINUTES) {
    summaryEl.textContent =
      "Max booking is 3 hours. Please shorten your selection.";
    bookBtn.disabled = true;
    return;
  }

  var hrs = Math.floor(duration / 60);
  var mins = duration % 60;
  var durText = (hrs > 0 ? hrs + "h " : "") + (mins > 0 ? mins + "m" : "");

  summaryEl.textContent =
    minutesToLabel(startMin) +
    " – " +
    minutesToLabel(endMin) +
    " · " +
    durText.trim();
  bookBtn.disabled = false;
}

function resetForm() {
  document.getElementById("startHour").value = "";
  document.getElementById("startMin").value = "";
  document.getElementById("endHour").value = "";
  document.getElementById("endMin").value = "";
  document.getElementById("startPeriod").value = "AM";
  document.getElementById("endPeriod").value = "PM";
  document.getElementById("bookingDay").textContent = "—";
  document.getElementById("bookingSummary").textContent =
    "Select a day, then drag a time slot on the calendar — or enter times manually.";
  document.getElementById("bookBtn").disabled = true;
  document.getElementById("peopleCount").value = "0";
  document.getElementById("attendeeRows").innerHTML = "";
  dragStartMin = null;
  dragEndMin = null;
}

function clearSelection() {
  resetForm();
  selectedDay = null;
  renderCalendar();
}

function confirmBooking() {
  if (dragStartMin === null || dragEndMin === null || selectedDay === null)
    return;

  var s = Math.min(dragStartMin, dragEndMin);
  var e = Math.max(dragStartMin, dragEndMin);
  var duration = e - s;

  if (e <= s) {
    document.getElementById("bookingSummary").textContent =
      "End time must be after start time.";
    return;
  }
  if (duration < MIN_MINUTES) {
    document.getElementById("bookingSummary").textContent =
      "Minimum booking is 30 minutes.";
    return;
  }
  if (duration > MAX_MINUTES) {
    document.getElementById("bookingSummary").textContent =
      "Max booking is 3 hours.";
    return;
  }

  var peopleCount = parseInt(document.getElementById("peopleCount").value);
  if (!peopleCount || peopleCount < 3) {
    document.getElementById("bookingSummary").textContent =
      "A minimum of 3 people is required to book a table.";
    return;
  }

  for (var p = 1; p <= peopleCount; p++) {
    var nameVal = document.getElementById("attendee-name-" + p).value.trim();
    var idVal = document.getElementById("attendee-id-" + p).value.trim();
    if (!nameVal || !idVal) {
      document.getElementById("bookingSummary").textContent =
        "Please fill in all fields before confirming.";
      return;
    }
    if (!/^[a-zA-Z\s'-]+$/.test(nameVal) || !/^\d{9}$/.test(idVal)) {
      document.getElementById("bookingSummary").textContent =
        "Please fix all errors before confirming.";
      return;
    }
  }

  var dates = getWeekDates();
  var key = makeBookingKey(dates[selectedDay]);
  if (!bookings[key]) bookings[key] = [];

  for (var i = 0; i < bookings[key].length; i++) {
    var bk = bookings[key][i];
    if (s < bk.endMin && e > bk.startMin) {
      document.getElementById("bookingSummary").textContent =
        "That time overlaps an existing booking. Please choose another time.";
      return;
    }
  }
  var attendees = [];

  for (var p = 1; p <= peopleCount; p++) {
    attendees.push({
      name: document.getElementById("attendee-name-" + p).value.trim(),
      id: document.getElementById("attendee-id-" + p).value.trim(),
    });
  }
  bookings[key].push({
    startMin: s,
    endMin: e,
    peopleCount: parseInt(document.getElementById("peopleCount").value, 10) || 0,
    notes: "",
  });

  var successMsg = "Booked: " + minutesToLabel(s) + " – " + minutesToLabel(e);
  dragStartMin = null;
  dragEndMin = null;
  resetForm();
  selectedDay = null;
  renderCalendar();
  updateStationStatuses();
  document.getElementById("bookingSummary").textContent = successMsg;
  document.getElementById("checkoutAlert").classList.add("active");
}

function shiftWeek(direction) {
  weekOffset += direction;
  selectedDay = null;
  dragStartMin = null;
  dragEndMin = null;
  resetForm();
  renderCalendar();
  setTimeout(updateNowLine, 0);
}

function renderAttendeeRows() {
  var count = parseInt(document.getElementById("peopleCount").value);
  var container = document.getElementById("attendeeRows");
  container.innerHTML = "";
  if (!count || count < 1) return;

  for (var i = 1; i <= count; i++) {
    var numLabel = document.createElement("div");
    numLabel.className = "attendee-number";
    numLabel.textContent = "Person " + i;

    var row = document.createElement("div");
    row.className = "attendee-row";

    function makeField(placeholder, inputId, errorId, validator, errorMsg) {
      var wrapper = document.createElement("div");
      wrapper.className = "attendee-id-wrapper";

      var input = document.createElement("input");
      input.className = "attendee-input";
      input.type = "text";
      input.placeholder = placeholder;
      input.id = inputId;

      var error = document.createElement("div");
      error.className = "attendee-id-error";
      error.id = errorId;
      error.textContent = errorMsg;

      input.addEventListener("input", function () {
        if (this.value === "") {
          this.classList.remove("input-error");
          error.style.display = "none";
        } else if (!validator(this.value)) {
          this.classList.add("input-error");
          error.style.display = "block";
        } else {
          this.classList.remove("input-error");
          error.style.display = "none";
        }
      });

      wrapper.appendChild(input);
      wrapper.appendChild(error);
      return wrapper;
    }

    var nameField = makeField(
      "Full Name",
      "attendee-name-" + i,
      "attendee-name-error-" + i,
      function (v) {
        return /^[a-zA-Z\s'-]+$/.test(v);
      },
      "Letters only.",
    );
    var idField = makeField(
      "Student ID",
      "attendee-id-" + i,
      "attendee-id-error-" + i,
      function (v) {
        return /^\d{9}$/.test(v);
      },
      "Must be 9 digits.",
    );

    row.appendChild(nameField);
    row.appendChild(idField);
    container.appendChild(numLabel);
    container.appendChild(row);
  }
}

function updateStationStatuses() {
  var now = new Date();
  var nowMin = now.getHours() * 60 + now.getMinutes();
  var todayKey = now.getFullYear() + "-" + now.getMonth() + "-" + now.getDate();

  document
    .querySelectorAll(".monitor[data-station]")
    .forEach(function (monitor) {
      var sn = monitor.getAttribute("data-station");
      var key = sn + "-" + todayKey;
      var bks = bookings[key] || [];
      var status = "available";

      for (var b = 0; b < bks.length; b++) {
        if (nowMin >= bks[b].startMin && nowMin < bks[b].endMin) {
          status = "occupied";
          break;
        }
      }

      monitor.classList.remove(
        "status-available",
        "status-reserved",
        "status-occupied",
      );
      monitor.classList.add("status-" + status);
    });
}
function renderEditAttendeeRows(count, existingAttendees) {
  var container = document.getElementById("editAttendeeRows");
  container.innerHTML = "";

  for (var i = 1; i <= count; i++) {
    var attendee = existingAttendees && existingAttendees[i - 1]
      ? existingAttendees[i - 1]
      : { name: "", id: "" };

    var numLabel = document.createElement("div");
    numLabel.className = "attendee-number";
    numLabel.textContent = "Person " + i;

    var row = document.createElement("div");
    row.className = "attendee-row";

    function makeField(value, placeholder, id) {
      var input = document.createElement("input");
      input.className = "attendee-input";
      input.type = "text";
      input.placeholder = placeholder;
      input.value = value;
      input.id = id;
      return input;
    }

    var nameField = makeField(
      attendee.name,
      "Full Name",
      "edit-attendee-name-" + i
    );

    var idField = makeField(
      attendee.id,
      "Student ID",
      "edit-attendee-id-" + i
    );

    row.appendChild(nameField);
    row.appendChild(idField);

    container.appendChild(numLabel);
    container.appendChild(row);
  }
}

function updateNowLine() {
  document.querySelectorAll(".now-line").forEach(function (el) {
    el.parentNode.removeChild(el);
  });

  var now = new Date();
  var nowMin = now.getHours() * 60 + now.getMinutes();
  if (nowMin < DAY_START * 60 || nowMin > DAY_END_WEEK * 60) return;

  var todayHeader = document.querySelector(".cal-col-body"); // find via grid order

  var cols = document.querySelectorAll(".cal-col");
  var dates = getWeekDates();
  for (var i = 0; i < cols.length; i++) {
    if (isToday(dates[i])) {
      var body = cols[i].querySelector(".cal-col-body");
      var topPx = (nowMin - DAY_START * 60) * PX_PER_MIN;
      var line = document.createElement("div");
      line.className = "now-line";
      line.style.top = topPx + "px";
      body.appendChild(line);
      break;
    }
  }
}

function openReservationEditor(bookingKey, bookingIndex) {
  var reservation = bookings[bookingKey] && bookings[bookingKey][bookingIndex];
  if (!reservation) return;

  activeEditKey = bookingKey;
  activeEditIndex = bookingIndex;

  document.getElementById("editReservationTime").textContent =
    minutesToLabel(reservation.startMin) + " – " + minutesToLabel(reservation.endMin);

  document.getElementById("editPeopleCount").value =
    reservation.peopleCount ? String(reservation.peopleCount) : "0";

  document.getElementById("editReservationNotes").value =
    reservation.notes || "";

  document.getElementById("reservationEditor").classList.add("active");
  
  renderEditAttendeeRows(
    reservation.peopleCount,
    reservation.attendees || []
  );

  document.getElementById("editPeopleCount").addEventListener("change", function () {
    var count = parseInt(this.value, 10);
    renderEditAttendeeRows(count, []);
  });
}

function closeReservationEditor() {
  document.getElementById("reservationEditor").classList.remove("active");
  activeEditKey = null;
  activeEditIndex = null;
}

function saveReservationEdit() {
  if (activeEditKey === null || activeEditIndex === null) return;

  var reservation = bookings[activeEditKey] && bookings[activeEditKey][activeEditIndex];
  if (!reservation) return;

  var peopleCount = parseInt(document.getElementById("editPeopleCount").value, 10);
  if (!peopleCount || peopleCount < 3) {
    alert("Please select at least 3 people.");
    return;
  }

  var attendees = [];

  for (var i = 1; i <= peopleCount; i++) {
    var name = document.getElementById("edit-attendee-name-" + i).value.trim();
    var id = document.getElementById("edit-attendee-id-" + i).value.trim();

    if (!name || !id) {
      alert("Please fill all attendee fields.");
      return;
    }

    attendees.push({ name: name, id: id });
  }

  reservation.peopleCount = peopleCount;
  reservation.attendees = attendees;
  reservation.notes = document.getElementById("editReservationNotes").value.trim();

  closeReservationEditor();
  renderCalendar();
  updateStationStatuses();
}

function deleteReservation() {
  if (activeEditKey === null || activeEditIndex === null) return;

  if (!bookings[activeEditKey]) return;

  bookings[activeEditKey].splice(activeEditIndex, 1);

  if (bookings[activeEditKey].length === 0) {
    delete bookings[activeEditKey];
  }

  closeReservationEditor();
  renderCalendar();
  updateStationStatuses();
}

setInterval(updateNowLine, 60000);
setInterval(updateStationStatuses, 60000);
