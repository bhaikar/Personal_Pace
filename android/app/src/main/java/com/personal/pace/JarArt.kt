package com.personal.pace

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import kotlin.math.ceil

// Render once per update at a bounded size, even for very large goals.
internal fun drawJar(context: Context, accent: Int, goal: JarGoal?): Bitmap {
    val image = Bitmap.createBitmap(288, 288, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(image)
    canvas.scale(3f, 3f)
    val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
        color = accent
    }
    val glass = Path().apply {
        moveTo(25f, 15f)
        lineTo(25f, 21f)
        quadTo(11f, 25f, 11f, 39f)
        lineTo(11f, 76f)
        quadTo(11f, 92f, 27f, 92f)
        lineTo(69f, 92f)
        quadTo(85f, 92f, 85f, 76f)
        lineTo(85f, 39f)
        quadTo(85f, 25f, 71f, 21f)
        lineTo(71f, 15f)
        close()
    }
    val complete = goal?.golden == true
    ink.alpha = if (complete) 62 else 25
    canvas.drawPath(glass, ink)
    ink.alpha = 255
    ink.style = Paint.Style.STROKE
    ink.strokeWidth = 3.5f
    canvas.drawPath(glass, ink)
    canvas.drawRoundRect(19f, 4f, 77f, 15f, 5f, 5f, ink)
    ink.strokeWidth = 2.5f
    canvas.drawLine(37f, 9.5f, 59f, 9.5f, ink)
    canvas.drawLine(18f, 39f, 18f, 50f, ink)
    canvas.drawLine(18f, 56f, 18f, 57f, ink)

    val edge = context.getColor(R.color.jar_edge)
    val coin = context.getColor(R.color.jar_coin)
    val shine = context.getColor(R.color.jar_light)
    val count = if (complete) 18 else ceil((goal?.percent ?: 0.0) * 0.18).toInt()
    // Fill from the middle outwards on alternating rows.
    for (i in 0 until count) {
        val row = i / 7 * 2 + if (i % 7 < 4) 0 else 1
        val x = floatArrayOf(40f, 56f, 24f, 72f, 48f, 32f, 64f)[i % 7]
        val y = 80f - 14f * row
        ink.style = Paint.Style.FILL
        ink.color = edge
        canvas.drawCircle(x, y, 8f, ink)
        ink.color = coin
        canvas.drawCircle(x, y - 0.6f, 6.6f, ink)
        ink.style = Paint.Style.STROKE
        ink.strokeWidth = 1.5f
        ink.color = shine
        canvas.drawArc(x - 4.5f, y - 5f, x + 4.5f, y + 4f, 195f, 66f, false, ink)
    }
    if (complete) {
        ink.color = coin
        ink.strokeWidth = 3f
        for ((x, y) in listOf(10f to 15f, 87f to 11f)) {
            canvas.drawLine(x - 4f, y, x + 4f, y, ink)
            canvas.drawLine(x, y - 6f, x, y + 6f, ink)
        }
    }
    return image
}
