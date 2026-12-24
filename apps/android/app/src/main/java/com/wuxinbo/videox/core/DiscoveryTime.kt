package com.wuxinbo.videox.core

import java.time.Instant
import java.time.OffsetDateTime
import java.time.format.DateTimeParseException

// History can contain PostgreSQL timestamps with a space and a short offset (+00).
internal fun discoveryInstant(value: String): Instant? {
    val iso = value.replace(' ', 'T')
    val shortOffset = iso.length > 18 && iso[iso.length - 3] in "+-"
    return try {
        OffsetDateTime.parse(if (shortOffset) "$iso:00" else iso).toInstant()
    } catch (_: DateTimeParseException) {
        null
    }
}
