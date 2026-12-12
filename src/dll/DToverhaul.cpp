/* DToverhaul_x64.ext.dll - brings the mod into the game without changing any file of the game.

   The game is a web page in a window: its program, made with Construct 3, shows that page with
   Microsoft's WebView2. When it starts, the program (through its WV2ExtManager.dll) loads every file
   beside it whose name ends in .ext.dll and calls the function WrapperExtInit in it. That is
   Construct's own way of adding native parts to a game, and it is how this file gets to run.

   It does one thing: it hands the text file DToverhaul.js, which lies beside it, to WebView2 as a script
   to run in the page before the page's own ones (AddScriptToExecuteOnDocumentCreated). All of the mod
   is in that text, for everyone to read (its sources: src/starter.js, src/host.js and src/pack).

   Construct does not give its extensions the WebView2 object, so this file has to be there when the
   program makes it:
     1. WrapperExtInit reads the text. Then GetProcAddress, in the program's own list of the Windows
        functions it uses, is replaced by a function in here.
     2. The program looks up WebView2's start function with it and is given one in here, which starts
        WebView2 in the same way but is told when WebView2 is ready.
     3. WebView2 is ready: GetProcAddress is put back. The functions of WebView2 that make the page's
        "controller" are replaced in the same way until the program has called one, then put back.
     4. The controller is there: WebView2 gets the text, and right after that, in the same call, the
        program is told about its controller and goes on as it would have without this file. The program
        opens its page only then, and WebView2 does what it is asked in the order it is asked.
   If a step fails, the program goes on without the mod. How far it came is written to DToverhaul.log,
   beside this file and new at every start. Nothing else is written, and nothing is sent anywhere.

   The way in (steps 1 to 4) was learned from BetterDT by JelenXP, https://github.com/JelenXP/BetterDT,
   a mod for the same game (MIT License). This is not its code: it was written anew, and it puts back
   what it replaced. Both can be in the game folder together. What an extension has to offer is written
   in Scirra's https://github.com/Scirra/Construct-Plugin-Steamworks (wrapper-extension, MIT License).

   Built by tools/build.py dll. The positions of WebView2's functions are fixed: Microsoft never changes
   an interface it has published. Microsoft's own description of them is the header WebView2.h. */
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <objbase.h>
#include <unknwn.h>
#include <cstdio>
#include <cstring>
#include <new>
#include <string>

#include "version.h"

extern "C" IMAGE_DOS_HEADER __ImageBase;

/* a name of its own: without one the compiler makes one up from the folder, and no two builds are the same */
namespace dtoverhaul {

/* ---- what belongs together with other files ---- */

/* the text beside this file, and its first and last words (tools/build.py: STARTER_BEGIN, STARTER_END) */
const wchar_t kTextFile[] = L"DToverhaul.js", kLogFile[] = L"DToverhaul.log";
const char kTextBegin[] = "/*dtmod-starter:begin ", kTextEnd[] = "/*dtmod-starter:end*/";
/* The text names the level of this file it needs. It goes up only if a later text has to be handed over
   differently (tools/build.py: STARTER_LEVEL). */
const int kLevel = 1;
/* nothing larger than this is taken for the text (tools/build.py: STARTER_MAX) */
const DWORD kMaxText = 8u << 20;

/* Asks the mod's loader in the page how it is (src/host.js, __dtModHost.info). "+": it runs. */
const wchar_t kQuestion[] =
    L"(function () {"
    L" var h = globalThis.__dtModHost, i = null;"
    L" try { i = h && h.info ? h.info() : null; } catch (e) {}"
    L" return i && i.running ? '+' + JSON.stringify(i) :"
    L"  '-' + (!globalThis.C3 ? 'the game has not loaded its script yet' : i ? JSON.stringify(i) : h ? 'the loader has not started' : 'there is no loader');"
    L"})()";
const UINT kAskEvery = 3000, kAskTimes = 30;

/* ---- WebView2, as far as it is used here: positions in the function tables, and interface ids ---- */

const char kStartFunction[] = "CreateWebViewEnvironmentWithOptionsInternal";   /* in EmbeddedBrowserWebView.dll */
using StartFunction = HRESULT(STDMETHODCALLTYPE*)(bool checkRunning, int runtimeType, PCWSTR userData, IUnknown* options, IUnknown* done);

enum : size_t {
    kInvoke = 3,                                /* every "...CompletedHandler" */
    kEnvCreateController = 3,                   /* ICoreWebView2Environment */
    kEnvVersion = 5,
    kEnv3CreateComposition = 9,                 /* ICoreWebView2Environment3 */
    kEnv10CreateControllerWithOptions = 21,     /* ICoreWebView2Environment10 */
    kEnv10CreateCompositionWithOptions = 22,
    kControllerWebView = 25,                    /* ICoreWebView2Controller */
    kWebViewAddScript = 27,                     /* ICoreWebView2 */
    kWebViewExecuteScript = 29,
};

const IID kEnvironment3 = { 0x80A22AE3, 0xBE7C, 0x4CE2, { 0xAF, 0xE1, 0x5A, 0x50, 0x05, 0x6C, 0xDE, 0xEB } };
const IID kEnvironment10 = { 0xEE0EB9DF, 0x6F12, 0x46CE, { 0xB5, 0x3F, 0x3F, 0x47, 0xB9, 0xC9, 0x28, 0xE0 } };
const IID kController = { 0x4D00C0D1, 0x9434, 0x4EB6, { 0x80, 0x78, 0x86, 0x97, 0xA5, 0x60, 0x33, 0x4F } };
const IID kEnvironmentDone = { 0x4E8A3389, 0xC9D8, 0x4BD2, { 0xB6, 0xB5, 0x12, 0x4F, 0xEE, 0x6C, 0xC1, 0x4D } };
const IID kControllerDone = { 0x6C4819F3, 0xC9B7, 0x4260, { 0x81, 0x27, 0xC9, 0xF5, 0xBD, 0xE7, 0xF6, 0x8C } };
const IID kCompositionDone = { 0x02FAB84B, 0x1428, 0x4FB7, { 0xAD, 0x45, 0x1B, 0x2E, 0x64, 0x73, 0x61, 0x84 } };
const IID kAddScriptDone = { 0xB99369F3, 0x9B11, 0x47B5, { 0xBC, 0x6F, 0x8E, 0x78, 0x95, 0xFC, 0xEA, 0x17 } };
const IID kExecuteScriptDone = { 0x49511172, 0xCC67, 0x4BCA, { 0x99, 0x23, 0x13, 0x71, 0x12, 0xF4, 0xC4, 0xCC } };

using CreateController = HRESULT(STDMETHODCALLTYPE*)(IUnknown* env, HWND window, IUnknown* done);
using CreateControllerWithOptions = HRESULT(STDMETHODCALLTYPE*)(IUnknown* env, HWND window, IUnknown* options, IUnknown* done);
using GetVersion = HRESULT(STDMETHODCALLTYPE*)(IUnknown* env, LPWSTR* version);
using GetWebView = HRESULT(STDMETHODCALLTYPE*)(IUnknown* controller, IUnknown** webView);
using RunScript = HRESULT(STDMETHODCALLTYPE*)(IUnknown* webView, PCWSTR script, IUnknown* done);
using InvokeFunction = HRESULT(STDMETHODCALLTYPE*)(IUnknown* handler, HRESULT result, void* value);

void** tableOf(IUnknown* object) { return *reinterpret_cast<void***>(object); }

template <class F> F functionOf(IUnknown* object, size_t position) { return reinterpret_cast<F>(tableOf(object)[position]); }

/* ---- the log ---- */

std::wstring g_folder, g_log;       /* where this file lies, with a \ at the end; the log file */
bool g_logStarted = false;

/* One line. If the folder cannot be written to, there is no log, and nothing else changes. */
void note(const char* format, ...)
{
    char line[2400];
    va_list args;
    va_start(args, format);
    int n = vsnprintf(line, sizeof line - 2, format, args);
    va_end(args);
    if (n < 0) return;
    if (n > static_cast<int>(sizeof line) - 3) n = static_cast<int>(sizeof line) - 3;
    line[n++] = '\r', line[n++] = '\n';
    const DWORD last = GetLastError();
    const HANDLE file = CreateFileW(g_log.c_str(), FILE_APPEND_DATA, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, nullptr,
                                    g_logStarted ? OPEN_ALWAYS : CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (file != INVALID_HANDLE_VALUE) {
        DWORD done = 0;
        WriteFile(file, line, static_cast<DWORD>(n), &done, nullptr);
        CloseHandle(file);
        g_logStarted = true;
    }
    SetLastError(last);
}

/* ---- the text ---- */

std::wstring g_text;        /* DToverhaul.js, as WebView2 wants it */

bool readText()
{
    const std::wstring path = g_folder + kTextFile;
    const HANDLE file = CreateFileW(path.c_str(), GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, nullptr, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (file == INVALID_HANDLE_VALUE) {
        const DWORD error = GetLastError();
        if (error == ERROR_FILE_NOT_FOUND) note("DToverhaul.js is missing: it belongs beside this file. The game runs without the mod.");
        else note("DToverhaul.js cannot be opened (error %lu). The game runs without the mod.", error);
        return false;
    }
    std::string text;
    LARGE_INTEGER size = {};
    const bool fits = GetFileSizeEx(file, &size) && size.QuadPart > 0 && size.QuadPart <= kMaxText;
    DWORD got = 0;
    try {
        text.resize(fits ? static_cast<size_t>(size.QuadPart) : 0);
    } catch (...) {
        CloseHandle(file);
        throw;
    }
    const bool whole = fits && ReadFile(file, &text[0], static_cast<DWORD>(text.size()), &got, nullptr) && got == text.size();
    CloseHandle(file);
    /* "/ * dtmod-starter:begin <level> <mod> <version> * /": a file that was cut off on its way, or
       another file of that name, is not handed over */
    int level = 0;
    char mod[64] = "", version[64] = "";
    const size_t end = text.rfind(kTextEnd);
    if (!whole || text.compare(0, sizeof kTextBegin - 1, kTextBegin) != 0 || end == std::string::npos ||
        sscanf_s(text.c_str() + sizeof kTextBegin - 1, "%d %63[a-z0-9-] %63[0-9.]", &level, mod, static_cast<unsigned>(sizeof mod), version, static_cast<unsigned>(sizeof version)) != 3) {
        note("DToverhaul.js is not whole, or not a file of this mod (%lld bytes). The game runs without the mod.", size.QuadPart);
        return false;
    }
    if (level > kLevel) {
        note("DToverhaul.js (%s %s) needs a newer DToverhaul_x64.ext.dll. The game runs without the mod.", mod, version);
        return false;
    }
    /* plain ASCII, so that no question of encoding can come up */
    g_text.reserve(text.size());
    for (const char c : text) {
        if (static_cast<unsigned char>(c) > 126 || c == 0) {
            note("DToverhaul.js was changed by a program that does not keep it plain text. The game runs without the mod.");
            return false;
        }
        g_text.push_back(static_cast<wchar_t>(c));
    }
    note("DToverhaul.js: %s %s, %zu characters", mod, version, text.size());
    return true;
}

/* ---- replacing a function in a table, and putting it back ---- */

/* Both kinds of table used here (the program's list of Windows functions, and the function tables of
   WebView2's objects) are data that is only read. Anything else is left alone. */
bool write(void** place, void* value)
{
    MEMORY_BASIC_INFORMATION page = {};
    DWORD before = 0;
    if (!VirtualQuery(place, &page, sizeof page) || page.State != MEM_COMMIT) return false;
    if (page.Protect & (PAGE_EXECUTE | PAGE_EXECUTE_READ | PAGE_EXECUTE_READWRITE | PAGE_EXECUTE_WRITECOPY | PAGE_GUARD | PAGE_NOACCESS)) return false;
    if (!VirtualProtect(place, sizeof(void*), PAGE_READWRITE, &before)) return false;
    InterlockedExchangePointer(place, value);
    VirtualProtect(place, sizeof(void*), before, &before);
    return true;
}

struct Replaced {
    void** place = nullptr;
    void* own = nullptr;        /* what was there before: stays known, for calls that still come */
    void* mine = nullptr;

    bool put(void** where, void* function)
    {
        if (own) return false;                  /* once is enough */
        place = where, own = *where, mine = function;
        if (write(where, function)) return true;
        place = nullptr, own = nullptr;
        return false;
    }
    /* Someone else (another mod) may have put their function over this one since. Theirs calls this one,
       so both stay: this one then only passes the call on. */
    void back()
    {
        if (place && *place == mine) write(place, own);
        place = nullptr;
    }
};

Replaced g_lookUp, g_controller, g_composition, g_controllerWithOptions, g_compositionWithOptions;

/* The place of a Windows function in the list of those the program itself uses. */
void** placeInProgram(const char* library, const char* function)
{
    BYTE* const base = reinterpret_cast<BYTE*>(GetModuleHandleW(nullptr));
    if (!base) return nullptr;
    const auto dos = reinterpret_cast<const IMAGE_DOS_HEADER*>(base);
    if (dos->e_magic != IMAGE_DOS_SIGNATURE) return nullptr;
    const auto nt = reinterpret_cast<const IMAGE_NT_HEADERS*>(base + dos->e_lfanew);
    if (nt->Signature != IMAGE_NT_SIGNATURE || nt->OptionalHeader.Magic != IMAGE_NT_OPTIONAL_HDR_MAGIC) return nullptr;
    const IMAGE_DATA_DIRECTORY& list = nt->OptionalHeader.DataDirectory[IMAGE_DIRECTORY_ENTRY_IMPORT];
    if (!list.VirtualAddress || !list.Size) return nullptr;
    for (auto from = reinterpret_cast<const IMAGE_IMPORT_DESCRIPTOR*>(base + list.VirtualAddress); from->Name; ++from) {
        if (_stricmp(reinterpret_cast<const char*>(base + from->Name), library) != 0 || !from->OriginalFirstThunk) continue;
        auto name = reinterpret_cast<const IMAGE_THUNK_DATA*>(base + from->OriginalFirstThunk);
        auto address = reinterpret_cast<IMAGE_THUNK_DATA*>(base + from->FirstThunk);
        for (; name->u1.AddressOfData; ++name, ++address) {
            if (IMAGE_SNAP_BY_ORDINAL(name->u1.Ordinal)) continue;
            if (strcmp(reinterpret_cast<const IMAGE_IMPORT_BY_NAME*>(base + name->u1.AddressOfData)->Name, function) == 0)
                return reinterpret_cast<void**>(&address->u1.Function);
        }
    }
    return nullptr;
}

/* ---- WebView2 tells that something is done ---- */

/* It does so by calling Invoke of an object it was given. For all the kinds used here that is the same
   to the machine: the three functions of IUnknown, then Invoke with a result and one pointer. */
class Done : public IUnknown {
public:
    explicit Done(const IID& kind) : kind_(kind) {}

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID iid, void** out) override
    {
        if (!out) return E_POINTER;
        *out = nullptr;
        if (!IsEqualIID(iid, __uuidof(IUnknown)) && !IsEqualIID(iid, kind_)) return E_NOINTERFACE;
        *out = this, AddRef();
        return S_OK;
    }
    ULONG STDMETHODCALLTYPE AddRef() override { return static_cast<ULONG>(InterlockedIncrement(&refs_)); }
    ULONG STDMETHODCALLTYPE Release() override
    {
        const LONG left = InterlockedDecrement(&refs_);
        if (!left) end();
        return static_cast<ULONG>(left);
    }
    virtual HRESULT STDMETHODCALLTYPE Invoke(HRESULT result, void* value) = 0;

protected:
    ~Done() = default;
    virtual void end() = 0;

private:
    const IID kind_;
    volatile LONG refs_ = 1;
};

/* tells the program itself, as WebView2 would have */
HRESULT tell(IUnknown* program, HRESULT result, void* value)
{
    return functionOf<InvokeFunction>(program, kInvoke)(program, result, value);
}

/* ---- step 4 and after: the text is handed over, the page is asked how the mod is ---- */

IUnknown* g_webView = nullptr;          /* held until the page has answered */
bool g_handedOver = false;              /* only once: the game has one page */
struct { UINT_PTR clock = 0; UINT times = 0; char last[2000] = "no answer"; } g_asking;

void stopAsking()
{
    if (g_asking.clock) KillTimer(nullptr, g_asking.clock), g_asking.clock = 0;
    if (IUnknown* const webView = g_webView) g_webView = nullptr, webView->Release();
}

class PageAnswered final : public Done {
public:
    PageAnswered() : Done(kExecuteScriptDone) {}
    HRESULT STDMETHODCALLTYPE Invoke(HRESULT result, void* value) override
    {
        /* the answer comes as a JSON text: "+{\"running\":... */
        const wchar_t* in = static_cast<const wchar_t*>(value);
        if (!g_asking.clock || FAILED(result) || !in || *in++ != L'"') return S_OK;
        const bool runs = *in == L'+';
        size_t n = 0;
        for (in += *in ? 1 : 0; *in && *in != L'"' && n < sizeof g_asking.last - 1; ++in) {
            if (*in == L'\\' && in[1]) ++in;
            g_asking.last[n++] = *in >= 32 && *in < 127 ? static_cast<char>(*in) : '?';
        }
        g_asking.last[n] = 0;
        if (runs) note("the mod runs: %s", g_asking.last), stopAsking();
        return S_OK;
    }
private:
    void end() override { delete this; }
};

void CALLBACK askPage(HWND, UINT, UINT_PTR, DWORD)
{
    if (!g_webView) return stopAsking();
    if (++g_asking.times > kAskTimes) {
        note("the mod does not run in the page: %s", g_asking.last);
        return stopAsking();
    }
    if (Done* const done = new (std::nothrow) PageAnswered) {
        functionOf<RunScript>(g_webView, kWebViewExecuteScript)(g_webView, kQuestion, done);
        done->Release();
    }
}

class TextTaken final : public Done {
public:
    TextTaken() : Done(kAddScriptDone) {}
    HRESULT STDMETHODCALLTYPE Invoke(HRESULT result, void*) override
    {
        if (SUCCEEDED(result)) note("WebView2 has the script");
        else note("WebView2 did not take the script (0x%08lX). The game runs without the mod.", static_cast<unsigned long>(result)), stopAsking();
        return S_OK;
    }
private:
    void end() override { delete this; }
};

void handOver(IUnknown* made)
{
    IUnknown *controller = nullptr, *webView = nullptr;
    if (SUCCEEDED(made->QueryInterface(kController, reinterpret_cast<void**>(&controller))) && controller) {
        functionOf<GetWebView>(controller, kControllerWebView)(controller, &webView);
        controller->Release();
    }
    HRESULT result = E_NOINTERFACE;
    if (webView) {
        Done* const done = new (std::nothrow) TextTaken;        /* without one, WebView2 just does not report back */
        result = functionOf<RunScript>(webView, kWebViewAddScript)(webView, g_text.c_str(), done);
        if (done) done->Release();
    }
    std::wstring().swap(g_text);
    g_handedOver = true;
    if (FAILED(result)) {
        note("the script could not be handed to WebView2 (0x%08lX). The game runs without the mod.", static_cast<unsigned long>(result));
        if (webView) webView->Release();
        return;
    }
    g_webView = webView;
    g_asking.clock = SetTimer(nullptr, 0, kAskEvery, askPage);
    if (!g_asking.clock) stopAsking();
}

/* stands in for the program's handler for "the controller is there" */
class ControllerReady final : public Done {
public:
    ControllerReady(const IID& kind, IUnknown* program) : Done(kind), program_(program) { program->AddRef(); }
    HRESULT STDMETHODCALLTYPE Invoke(HRESULT result, void* value) override
    {
        if (SUCCEEDED(result) && value && !g_handedOver) handOver(static_cast<IUnknown*>(value));
        return tell(program_, result, value);
    }

private:
    void end() override { program_->Release(), delete this; }
    IUnknown* const program_;
};

/* ---- step 3: the functions that make the controller ---- */

/* the object the program is told with; the program's own one if there is no memory for ours */
IUnknown* standIn(const IID& kind, IUnknown* program)
{
    Done* const done = program && !g_handedOver ? new (std::nothrow) ControllerReady(kind, program) : nullptr;
    if (done) return done;
    if (program) program->AddRef();
    return program;
}

void controllerFunctionsBack()
{
    g_controller.back(), g_composition.back(), g_controllerWithOptions.back(), g_compositionWithOptions.back();
}

HRESULT callCreate(const Replaced& replaced, const IID& kind, IUnknown* env, HWND window, IUnknown* program)
{
    IUnknown* const done = standIn(kind, program);
    const HRESULT result = reinterpret_cast<CreateController>(replaced.own)(env, window, done);
    if (done) done->Release();
    if (SUCCEEDED(result)) controllerFunctionsBack();
    return result;
}

HRESULT callCreateWithOptions(const Replaced& replaced, const IID& kind, IUnknown* env, HWND window, IUnknown* options, IUnknown* program)
{
    IUnknown* const done = standIn(kind, program);
    const HRESULT result = reinterpret_cast<CreateControllerWithOptions>(replaced.own)(env, window, options, done);
    if (done) done->Release();
    if (SUCCEEDED(result)) controllerFunctionsBack();
    return result;
}

HRESULT STDMETHODCALLTYPE createController(IUnknown* env, HWND window, IUnknown* program)
{
    return callCreate(g_controller, kControllerDone, env, window, program);
}
HRESULT STDMETHODCALLTYPE createComposition(IUnknown* env, HWND window, IUnknown* program)
{
    return callCreate(g_composition, kCompositionDone, env, window, program);
}
HRESULT STDMETHODCALLTYPE createControllerWithOptions(IUnknown* env, HWND window, IUnknown* options, IUnknown* program)
{
    return callCreateWithOptions(g_controllerWithOptions, kControllerDone, env, window, options, program);
}
HRESULT STDMETHODCALLTYPE createCompositionWithOptions(IUnknown* env, HWND window, IUnknown* options, IUnknown* program)
{
    return callCreateWithOptions(g_compositionWithOptions, kCompositionDone, env, window, options, program);
}

/* stands in for the program's handler for "WebView2 is ready" */
class EnvironmentReady final : public Done {
public:
    explicit EnvironmentReady(IUnknown* program) : Done(kEnvironmentDone), program_(program) { program->AddRef(); }
    HRESULT STDMETHODCALLTYPE Invoke(HRESULT result, void* value) override
    {
        IUnknown* const env = static_cast<IUnknown*>(value);
        if (SUCCEEDED(result) && env && !g_handedOver) {
            g_lookUp.back();
            LPWSTR version = nullptr;
            functionOf<GetVersion>(env, kEnvVersion)(env, &version);
            note("WebView2 %ls is ready", version ? version : L"(no version)");
            CoTaskMemFree(version);
            g_controller.put(&tableOf(env)[kEnvCreateController], reinterpret_cast<void*>(createController));
            IUnknown* later = nullptr;
            if (SUCCEEDED(env->QueryInterface(kEnvironment3, reinterpret_cast<void**>(&later))) && later) {
                g_composition.put(&tableOf(later)[kEnv3CreateComposition], reinterpret_cast<void*>(createComposition));
                later->Release(), later = nullptr;
            }
            if (SUCCEEDED(env->QueryInterface(kEnvironment10, reinterpret_cast<void**>(&later))) && later) {
                g_controllerWithOptions.put(&tableOf(later)[kEnv10CreateControllerWithOptions], reinterpret_cast<void*>(createControllerWithOptions));
                g_compositionWithOptions.put(&tableOf(later)[kEnv10CreateCompositionWithOptions], reinterpret_cast<void*>(createCompositionWithOptions));
                later->Release();
            }
        } else if (FAILED(result)) note("WebView2 could not be started (0x%08lX)", static_cast<unsigned long>(result));
        return tell(program_, result, value);
    }

private:
    void end() override { program_->Release(), delete this; }
    IUnknown* const program_;
};

/* ---- steps 1 and 2: the program looks up WebView2's start function and calls it ---- */

StartFunction g_start = nullptr;

HRESULT STDMETHODCALLTYPE startWebView(bool checkRunning, int runtimeType, PCWSTR userData, IUnknown* options, IUnknown* program)
{
    IUnknown* const done = program && !g_handedOver ? new (std::nothrow) EnvironmentReady(program) : nullptr;
    const HRESULT result = g_start(checkRunning, runtimeType, userData, options, done ? done : program);
    if (done) done->Release();
    return result;
}

FARPROC WINAPI lookUp(HMODULE library, LPCSTR name)
{
    const FARPROC found = reinterpret_cast<decltype(&GetProcAddress)>(g_lookUp.own)(library, name);
    /* a name that is a small number asks by number, not by name */
    if (!found || reinterpret_cast<ULONG_PTR>(name) <= 0xFFFF || strcmp(name, kStartFunction) != 0) return found;
    if (found != reinterpret_cast<FARPROC>(startWebView)) g_start = reinterpret_cast<StartFunction>(found);
    return reinterpret_cast<FARPROC>(startWebView);
}

/* What the program gets back for WrapperExtInit: an object with Construct's functions for an extension.
   Nothing in here needs to be told anything, except that the program ends. */
class Extension {
public:
    virtual void Release() { stopAsking(); }
    virtual void OnWebMessage(const char*, size_t, const void*, double) {}
    virtual void OnMainWindowCreated(HWND) {}
    virtual void Init() {}
} g_extension;

bool start()
{
    /* the folder of this file, whatever the program's current folder is */
    std::wstring path(32768, L'\0');
    path.resize(GetModuleFileNameW(reinterpret_cast<HMODULE>(&__ImageBase), &path[0], static_cast<DWORD>(path.size())));
    const size_t slash = path.find_last_of(L'\\');
    if (slash == std::wstring::npos) return false;
    g_folder = path.substr(0, slash + 1), g_log = g_folder + kLogFile;
    SYSTEMTIME now;
    GetLocalTime(&now);
    note("DToverhaul_x64.ext.dll %s, started %04d-%02d-%02d %02d:%02d:%02d", DTO_VERSION_TEXT, now.wYear, now.wMonth, now.wDay, now.wHour, now.wMinute, now.wSecond);
    if (!readText()) return false;
    /* from here on functions in here can be called until the program ends, so this file stays loaded */
    HMODULE self = nullptr;
    void** const place = placeInProgram("KERNEL32.dll", "GetProcAddress");
    if (!place || !GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_PIN, reinterpret_cast<LPCWSTR>(&__ImageBase), &self) ||
        !g_lookUp.put(place, reinterpret_cast<void*>(lookUp))) {
        note("this program is not built the way the game was: there is no place to wait for WebView2. The game runs without the mod.");
        return false;
    }
    note("waiting for the game to start WebView2");
    return true;
}

}  // namespace dtoverhaul

/* Called by WV2ExtManager.dll right after it has loaded this file. Without an object in return it lets
   go of this file again. */
extern "C" __declspec(dllexport) void* WrapperExtInit(void*)
{
    try {
        return dtoverhaul::start() ? &dtoverhaul::g_extension : nullptr;
    } catch (...) {     /* no memory */
        return dtoverhaul::g_lookUp.own ? &dtoverhaul::g_extension : nullptr;
    }
}
