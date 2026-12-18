using DeutschQuest.Application.Exceptions;
using FluentValidation;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace DeutschQuest.Api.Middleware;

public sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var requestId = httpContext.TraceIdentifier;

        ProblemDetails problem = exception switch
        {
            UnauthorizedPrincipalException ex => new ProblemDetails
            {
                Status = StatusCodes.Status401Unauthorized,
                Title = "Chưa xác thực",
                Detail = ex.Message,
                Type = "https://deutschquest.local/problems/unauthorized"
            },
            ForbiddenPrincipalException ex => new ProblemDetails
            {
                Status = StatusCodes.Status403Forbidden,
                Title = "Không có quyền truy cập",
                Detail = ex.Message,
                Type = "https://deutschquest.local/problems/forbidden"
            },
            StaleEpochException ex => CreateStaleEpochProblem(ex),
            SyncConflictException ex => CreateConflictProblem(ex),
            InvalidBackupException ex => CreateInvalidBackupProblem(ex),
            ValidationException ex => new ValidationProblemDetails(
                ex.Errors
                    .GroupBy(e => e.PropertyName)
                    .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).ToArray()))
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Dữ liệu đầu vào không hợp lệ",
                Type = "https://deutschquest.local/problems/validation"
            },
            BadHttpRequestException ex when ex.StatusCode == StatusCodes.Status413PayloadTooLarge => new ProblemDetails
            {
                Status = StatusCodes.Status413PayloadTooLarge,
                Title = "Kích thước yêu cầu vượt giới hạn cho phép",
                Detail = "Payload vượt trần 256 KiB.",
                Type = "https://deutschquest.local/problems/payload-too-large"
            },
            BadHttpRequestException => new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Yêu cầu không hợp lệ",
                Detail = "Định dạng JSON hoặc tham số không đúng hợp đồng API.",
                Type = "https://deutschquest.local/problems/bad-request"
            },
            _ => new ProblemDetails
            {
                Status = StatusCodes.Status500InternalServerError,
                Title = "Lỗi hệ thống tạm thời",
                Detail = "Đã xảy ra lỗi không mong muốn. Vui lòng thử lại sau.",
                Type = "https://deutschquest.local/problems/internal"
            }
        };

        problem.Extensions["requestId"] = requestId;

        if ((problem.Status ?? 500) >= 500)
        {
            logger.LogError(exception, "Unhandled exception for request {RequestId} on {Method} {Path}",
                requestId, httpContext.Request.Method, httpContext.Request.Path.Value);
        }
        else
        {
            logger.LogWarning("Handled API error {Status} for request {RequestId} on {Method} {Path}",
                problem.Status, requestId, httpContext.Request.Method, httpContext.Request.Path.Value);
        }

        httpContext.Response.StatusCode = problem.Status ?? StatusCodes.Status500InternalServerError;
        await httpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
        return true;
    }

    private static ProblemDetails CreateStaleEpochProblem(StaleEpochException ex)
    {
        var p = new ProblemDetails
        {
            Status = StatusCodes.Status410Gone,
            Title = "Epoch đồng bộ đã hết hạn",
            Detail = ex.Message,
            Type = "https://deutschquest.local/problems/stale-epoch"
        };
        p.Extensions["clientEpoch"] = ex.ClientEpoch;
        p.Extensions["minAcceptedEpoch"] = ex.MinAcceptedEpoch;
        p.Extensions["currentEpoch"] = ex.CurrentEpoch;
        return p;
    }

    private static ProblemDetails CreateConflictProblem(SyncConflictException ex)
    {
        var p = new ProblemDetails
        {
            Status = StatusCodes.Status409Conflict,
            Title = "Xung đột phiên bản dữ liệu",
            Detail = ex.Message,
            Type = "https://deutschquest.local/problems/sync-conflict"
        };
        if (ex.Detail is not null)
        {
            p.Extensions["conflict"] = ex.Detail;
        }
        return p;
    }

    private static ProblemDetails CreateInvalidBackupProblem(InvalidBackupException ex)
    {
        var p = new ProblemDetails
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "Bản sao lưu không hợp lệ",
            Detail = ex.Message,
            Type = "https://deutschquest.local/problems/invalid-backup"
        };
        p.Extensions["errors"] = ex.Errors;
        return p;
    }
}
